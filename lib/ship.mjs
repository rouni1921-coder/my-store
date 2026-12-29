// إرسال طلبية إلى شركة التوصيل من الخادم (المتصفح لا يستطيع مخاطبة الشركات مباشرة)
const FIREBASE_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCYfdBi_5JfIEjZxQgNsyIbgIwQNunlqLE";

const fail = (error, uncertain = false) => Response.json({ error, uncertain });

async function signedIn(request) {
  const idToken = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!idToken) return false;
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  return res.ok;
}

const builders = {
  Yalidine({ keys, order: o, desk }) {
    const [first, ...rest] = o.name.trim().split(/\s+/);
    return {
      url: "https://api.yalidine.app/v1/parcels/",
      headers: { "X-API-ID": keys.id, "X-API-TOKEN": keys.token },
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
  "ZR Express"({ keys, order: o }) {
    return {
      url: "https://procolis.com/api_v1/add_colis",
      headers: { token: keys.token, key: keys.id },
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
  NOEST({ keys, order: o, desk }) {
    return {
      url: "https://app.noest-dz.com/api/public/create/order",
      headers: { Authorization: "Bearer " + keys.token },
      body: {
        user_guid: keys.id, reference: o.reference, client: o.name, phone: o.phone, adresse: o.commune,
        wilaya_id: o.wilaya, commune: o.commune, montant: o.total, produit: o.product,
        type_id: 1, stop_desk: o.stopDesk ? 1 : 0, ...(o.stopDesk && { station_code: desk }), stock: 0,
      },
      read: (d) => d && { ok: d.success === true, tracking: d.tracking, message: d.message || JSON.stringify(d.errors || d.error) },
    };
  },
  Ecotrack({ keys, order: o }) {
    // نقبل اسم النطاق فقط حتى لا يُرسل المفتاح إلى موقع آخر
    if (!/^[a-z0-9-]+$/.test(keys.domain || "")) return null;
    return {
      url: `https://${keys.domain}.ecotrack.dz/api/v1/create/order`,
      headers: { Authorization: "Bearer " + keys.token },
      body: {
        reference: o.reference, nom_client: o.name, telephone: o.phone, adresse: o.commune, commune: o.commune,
        code_wilaya: o.wilaya, montant: o.total, produit: o.product, type: 1, stop_desk: o.stopDesk ? 1 : 0,
      },
      read: (d) => d && { ok: d.success === true, tracking: d.tracking, message: d.message },
    };
  },
};

export async function handleShip(request) {
  let input;
  try {
    if (!(await signedIn(request))) return fail("سجل الدخول من جديد");
    input = await request.json();
  } catch {
    return fail("طلب غير صالح");
  }
  const job = builders[input.courier]?.(input);
  if (!job) return fail("تحقق من إعدادات الشركة");

  let res, data;
  try {
    res = await fetch(job.url, {
      method: "POST",
      headers: { ...job.headers, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(job.body),
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    data = await res.json().catch(() => null);
  } catch {
    return fail("لم ترد الشركة. تفقد حسابك عندها قبل إعادة الإرسال.", true);
  }
  if (res.status === 401 || res.status === 403) return fail(input.courier + " رفضت المفاتيح");
  if (res.status >= 500) return fail("خطأ عند الشركة. تفقد حسابك قبل إعادة الإرسال.", true);

  const result = job.read(data);
  if (result?.ok && result.tracking) return Response.json({ tracking: String(result.tracking) });
  const reason = result?.message || data?.message || "رمز " + res.status;
  return fail("الشركة رفضت الطلبية: " + String(reason).slice(0, 200), Boolean(result?.ok) || (res.ok && !result));
}
