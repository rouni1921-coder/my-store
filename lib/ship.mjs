// إرسال طلبية إلى شركة التوصيل من الخادم (المتصفح لا يستطيع مخاطبة الشركات مباشرة)
import { couriers } from "./couriers.mjs";
import { readDoc } from "./db/core.mjs";
import { userFrom } from "./db/handler.mjs";

const fail = (error, uncertain = false) => Response.json({ error, uncertain });

// بريد مؤكد، وحساب غير معطل، ومتجر غير موقوف
async function merchant(request, db) {
  const user = await userFrom(request);
  if (!user?.emailVerified) return null;
  const store = await readDoc(db, "stores/" + user.uid);
  return store && store.active !== false ? user : null;
}

// قفل على الخادم: طلب واحد فقط يخرج للشركة خلال دقيقة
const LOCK_MS = 60000;
async function lock(db, path, courier, now = Date.now()) {
  const r = await db.prepare(
    `UPDATE docs SET data = json_set(data, '$.shipAt', ?) WHERE path = ? AND json_extract(data,'$.sending') = ?
     AND json_extract(data,'$.tracking') IS NULL AND coalesce(json_extract(data,'$.shipAt'), 0) < ?`
  ).bind(now, path, courier, now - LOCK_MS).run();
  return r.meta.changes === 1;
}
const unlock = (db, path) => db.prepare("UPDATE docs SET data = json_remove(data, '$.shipAt') WHERE path = ?").bind(path).run();

// العناوين من الفهرس فقط. في Ecotrack العام نقبل اسم النطاق فقط حتى لا يُرسل المفتاح إلى موقع آخر
export function base(company, keys) {
  if (company.url) return company.url;
  return /^[a-z0-9-]+$/.test(keys.domain || "") ? `https://${keys.domain}.ecotrack.dz` : null;
}
export const auth = {
  yalidine: (k) => ({ "X-API-ID": k.id, "X-API-TOKEN": k.token }),
  procolis: (k) => ({ token: k.token, key: k.id }),
  noest: (k) => ({ Authorization: "Bearer " + k.token }),
  ecotrack: (k) => ({ Authorization: "Bearer " + k.token }),
  maystro: (k) => ({ Authorization: "Token " + k.token }),
};
// مسار قراءة فقط لاختبار المفاتيح بلا إنشاء طلبية
const testPath = { yalidine: "/v1/wilayas/", procolis: "/token", ecotrack: "/api/v1/get/wilayas", maystro: "/base/wilayas/?country=1" };

export const call = (url, headers, body) => fetch(url, {
  method: body ? "POST" : "GET",
  headers: { ...headers, "Content-Type": "application/json", Accept: "application/json" },
  ...(body && { body: JSON.stringify(body) }),
  redirect: "manual",
  signal: AbortSignal.timeout(8000),
});

const plain = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9\u0621-\u064a]/g, "");

// Maystro لا يقبل اسم البلدية بل رقمها عنده
async function maystroCommune(url, headers, o) {
  const res = await call(`${url}/base/communes/?wilaya=${o.wilaya}`, headers);
  const data = await res.json().catch(() => null);
  const rows = Array.isArray(data) ? data : data?.results || data?.list || [];
  const wanted = plain(o.commune);
  return rows.find((r) => Object.values(r).some((v) => typeof v === "string" && plain(v) === wanted))?.id;
}

const builders = {
  yalidine({ url, order: o, desk }) {
    const [first, ...rest] = o.name.trim().split(/\s+/);
    return {
      url: url + "/v1/parcels/",
      body: [{
        order_id: o.reference, from_wilaya_name: o.fromWilayaName, firstname: first, familyname: rest.join(" ") || first,
        contact_phone: o.phone, address: o.commune, to_commune_name: o.commune, to_wilaya_name: o.wilayaName,
        product_list: o.product, price: o.total, do_insurance: false, declared_value: o.total,
        length: 0, width: 0, height: 0, weight: 0, freeshipping: true,
        is_stopdesk: o.stopDesk, ...(o.stopDesk && { stopdesk_id: desk }), has_exchange: false,
      }],
      read: (d) => {
        const r = d?.[o.reference];
        return r && { ok: String(r.success) === "true", tracking: r.tracking, message: r.message };
      },
    };
  },
  procolis({ url, order: o }) {
    return {
      url: url + "/add_colis",
      body: { Colis: [{
        Tracking: o.reference, TypeLivraison: o.stopDesk ? "1" : "0", TypeColis: "0", Confrimee: "0",
        Client: o.name, MobileA: o.phone, Adresse: o.commune, IDWilaya: String(o.wilaya), Commune: o.commune,
        Total: String(o.total), TProduit: o.product, id_Externe: o.reference,
      }] },
      read: (d) => {
        const r = d?.Colis?.[0];
        return r && { ok: r.MessageRetour === "Good", tracking: r.Tracking, message: r.MessageRetour };
      },
    };
  },
  noest({ url, keys, order: o, desk }) {
    return {
      url: url + "/create/order",
      body: {
        api_token: keys.token, user_guid: keys.id, reference: o.reference, client: o.name, phone: o.phone, adresse: o.commune,
        wilaya_id: o.wilaya, commune: o.commune, montant: o.total, produit: o.product,
        type_id: 1, stop_desk: o.stopDesk ? 1 : 0, ...(o.stopDesk && { station_code: desk }), stock: 0,
      },
      read: (d) => d && { ok: d.success === true, tracking: d.tracking, message: d.message || JSON.stringify(d.errors || d.error) },
    };
  },
  ecotrack({ url, order: o }) {
    return {
      url: url + "/api/v1/create/order",
      body: {
        reference: o.reference, nom_client: o.name, telephone: o.phone, adresse: o.commune, commune: o.commune,
        code_wilaya: o.wilaya, montant: o.total, produit: o.product, type: 1, stop_desk: o.stopDesk ? 1 : 0,
      },
      read: (d) => d && { ok: d.success === true, tracking: d.tracking, message: d.message },
    };
  },
  maystro({ url, order: o, communeId }) {
    const details = [{ description: o.product, quantity: 1 }];
    return {
      url: url + "/stores/orders/",
      body: {
        wilaya: o.wilaya, commune: communeId, destination_text: o.commune, customer_name: o.name, customer_phone: o.phone,
        product_price: o.total, delivery_type: o.stopDesk ? 1 : 0, express: false, source: 4, external_order_id: o.reference,
        details, products: details,
      },
      read: (d) => {
        const id = d?.display_id || d?.tracking || d?.id;
        return d && { ok: Boolean(id), tracking: id, message: d.detail || d.message || JSON.stringify(d).slice(0, 150) };
      },
    };
  },
};

export async function handleShip(request, env) {
  let input, user;
  try {
    user = await merchant(request, env.DB);
    if (!user) return fail("سجل الدخول من جديد وأكد بريدك الإلكتروني. إذا كان متجرك موقوفاً تواصل مع الإدارة.");
    input = await request.json();
  } catch {
    return fail("طلب غير صالح");
  }
  const { courier: name, keys, test } = input || {};
  const company = Object.hasOwn(couriers, name) ? couriers[name] : null;
  const url = company && keys?.token && base(company, keys);
  if (!url) return fail("تحقق من إعدادات الشركة");
  const headers = auth[company.api](keys);

  if (test) {
    const path = testPath[company.api];
    if (!path) return fail(name + " لا توفر اختباراً، جرّب بطلبية واحدة");
    try {
      const res = await call(url + path, headers);
      if (res.status === 401 || res.status === 403) return fail(name + " رفضت المفاتيح");
      return res.ok ? Response.json({ ok: true }) : fail("رد غير متوقع من " + name + " (رمز " + res.status + ")");
    } catch {
      return fail("لم ترد الشركة، حاول لاحقاً");
    }
  }

  let communeId;
  if (company.api === "maystro") {
    try {
      communeId = await maystroCommune(url, headers, input.order);
    } catch {
      return fail("لم ترد Maystro، حاول لاحقاً");
    }
    if (!communeId) return fail("لم نجد البلدية عند Maystro. تحقق من المفتاح ومن اسم البلدية.");
  }

  const path = `stores/${user.uid}/orders/${String(input.order?.reference || "").replace(/\//g, "")}`;
  if (!(await lock(env.DB, path, name))) return fail("هذه الطلبية أُرسلت أو قيد الإرسال، حدّث القائمة", true);
  const job = builders[company.api]({ ...input, url, communeId });
  let res, data;
  try {
    res = await call(job.url, headers, job.body);
    data = await res.json().catch(() => null);
  } catch {
    return fail("لم ترد الشركة. تفقد حسابك عندها قبل إعادة الإرسال.", true);
  }
  if (res.status === 401 || res.status === 403) { await unlock(env.DB, path); return fail(name + " رفضت المفاتيح"); }
  if (res.status >= 500) return fail("خطأ عند الشركة. تفقد حسابك قبل إعادة الإرسال.", true);

  const result = job.read(data);
  if (result?.ok && result.tracking) {
    const out = { tracking: String(result.tracking) };
    // NOEST: الطلبية تبقى مسودة حتى تُصادق، وإلا لا تأتي الشركة لأخذها
    if (company.api === "noest") {
      const ok = await call(url + "/valid/order", headers, { api_token: keys.token, user_guid: keys.id, tracking: out.tracking })
        .then(async (r) => r.ok && (await r.json()).success === true).catch(() => false);
      if (!ok) out.warning = "أُنشئت في NOEST لكن لم تُصادق. صادق عليها من حسابك عندهم.";
    }
    return Response.json(out);
  }
  const reason = result?.message || data?.message || "رمز " + res.status;
  const uncertain = Boolean(result?.ok) || (res.ok && !result);
  if (!uncertain) await unlock(env.DB, path);
  return fail("الشركة رفضت الطلبية: " + String(reason).slice(0, 200), uncertain);
}
