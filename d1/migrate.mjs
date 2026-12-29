// نسخ بيانات المتاجر من Firestore إلى D1 (تشغيل يدوي: node d1/migrate.mjs)
// يعتمد على: npm i firebase-admin  وملف مفتاح الخدمة في متغير البيئة FIREBASE_SERVICE_ACCOUNT
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) throw new Error("أضف متغير البيئة FIREBASE_SERVICE_ACCOUNT أولاً");
const key = JSON.parse(raw);

async function accessToken() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({
    iss: key.client_email, scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/cloud-platform",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600,
  });
  const assertion = unsigned + "." + createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || res.status);
  return data.access_token;
}

const PROJECT = "my-store-ea178";
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const token = await accessToken();
const fsHeaders = { Authorization: "Bearer " + token };

// قراءة وثيقة Firestore وتحويلها إلى كائن عادي
function decode(v) {
  if (v === null || v === undefined) return null;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
  return Object.values(v)[0];
}
function docFields(d) {
  const f = d.fields || {};
  const out = {};
  for (const [k, v] of Object.entries(f)) out[k] = decode(v);
  return out;
}
async function list(col) {
  const res = await fetch(`${FS}/${col}?pageSize=300`, { headers: fsHeaders });
  if (!res.ok) throw new Error("Firestore " + res.status + " عند قراءة " + col);
  const data = await res.json();
  return (data.documents || []).map((d) => ({ id: d.name.split("/").pop(), fields: docFields(d) }));
}

// D1 REST API
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const DBID = process.env.CLOUDFLARE_D1_ID;
const CFTOKEN = process.env.CLOUDFLARE_API_TOKEN;
if (!ACCOUNT || !DBID || !CFTOKEN) throw new Error("أضف CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_D1_ID و CLOUDFLARE_API_TOKEN");

let seq = 0;
async function d1(sql, params = []) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DBID}/query`, {
    method: "POST",
    headers: { Authorization: "Bearer " + CFTOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error("D1: " + JSON.stringify(data.errors || res.status));
  seq++;
  if (seq % 50 === 0) console.log("...", seq, "أمر");
  return data.result;
}

const j = (v) => JSON.stringify(v ?? {});
const esc = (s, max) => String(s ?? "").slice(0, max);

// 1) المتاجر
const stores = await list("stores");
console.log("متاجر:", stores.length);
for (const { id: uid, fields: s } of stores) {
  const config = {};
  await d1(
    `INSERT INTO stores (uid, slug, name, phone, wilaya, active, plan, plan_until, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(uid) DO UPDATE SET slug=excluded.slug, name=excluded.name, phone=excluded.phone,
       wilaya=excluded.wilaya, active=excluded.active, plan=excluded.plan, plan_until=excluded.plan_until`,
    [uid, esc(s.slug, 30), esc(s.name, 60), esc(s.phone, 15), s.wilaya ?? 1, s.active === false ? 0 : 1, s.plan || null, s.planUntil || null, s.createdAt || Date.now()]
  );
  // إعدادات المتجر الفرعية (rates/design/pixels/couriers) تُجمع من المسارات المعروفة
  for (const key of ["rates", "design", "pixels"]) {
    try {
      const res = await fetch(`${FS}/stores/${uid}/config/${key}`, { headers: fsHeaders });
      if (res.ok) config[key] = docFields(await res.json());
    } catch { }
  }
  for (const key of Object.keys(config)) {
    const data = key === "rates" ? { home: config[key].home || {}, desk: config[key].desk || {} } : config[key];
    await d1(
      `INSERT INTO store_config (uid, key, data) VALUES (?, ?, ?)
       ON CONFLICT(uid, key) DO UPDATE SET data=excluded.data`,
      [uid, key, j(data)]
    );
  }
  // 2) المنتجات
  const products = await list(`stores/${uid}/products`).catch(() => []);
  for (const { id, fields: p } of products) {
    await d1(
      `INSERT INTO products (id, uid, name, price, sale, description, image, video, type, bump, bump_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, price=excluded.price, sale=excluded.sale,
         description=excluded.description, image=excluded.image, video=excluded.video, type=excluded.type,
         bump=excluded.bump, bump_price=excluded.bump_price`,
      [id, uid, esc(p.name, 100), p.price, p.sale || 0, esc(p.description, 2000), esc(p.image, 90000), esc(p.video || "", 500),
       p.type === "digital" ? "digital" : "physical", esc(p.bump || "", 40), p.bumpPrice || 0]
    );
    // صفحة المنتج التفصيلية
    try {
      const res = await fetch(`${FS}/stores/${uid}/pages/${id}`, { headers: fsHeaders });
      if (res.ok) {
        const page = docFields(await res.json());
        await d1(`INSERT INTO pages (uid, product_id, data) VALUES (?, ?, ?)
                  ON CONFLICT(uid, product_id) DO UPDATE SET data=excluded.data`, [uid, id, j(page)]);
      }
    } catch { }
  }
  // 3) القسائم
  const coupons = await list(`stores/${uid}/coupons`).catch(() => []);
  for (const { id: code, fields: c } of coupons) {
    await d1(
      `INSERT INTO coupons (uid, code, percent, active) VALUES (?, ?, ?, ?)
       ON CONFLICT(uid, code) DO UPDATE SET percent=excluded.percent, active=excluded.active`,
      [uid, esc(code, 20), c.percent || 0, c.active === false ? 0 : 1]
    );
  }
  // 4) الطلبيات
  const orders = await list(`stores/${uid}/orders`).catch(() => []);
  for (const { id, fields: o } of orders) {
    await d1(
      `INSERT INTO orders (id, uid, product_id, product_name, qty, unit_price, discount, coupon, bump_name, bump_price,
                           fee, total, type, wilaya, commune, name, phone, status, sending, courier, tracking, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status=excluded.status, sending=excluded.sending,
         courier=excluded.courier, tracking=excluded.tracking`,
      [id, uid, esc(o.productId, 40), esc(o.productName, 100), o.qty || 1, o.unitPrice || 0, o.discount || 0,
       esc(o.coupon || "", 20), esc(o.bumpName || "", 100), o.bumpPrice || 0, o.fee || 0, o.total || 0,
       o.type === "digital" ? "digital" : o.type === "desk" ? "desk" : "home", o.wilaya || 0, esc(o.commune || "", 60),
       esc(o.name, 60), esc(o.phone, 15), esc(o.status || "new", 12), o.sending || null, o.courier || null,
       o.tracking || null, o.createdAt || Date.now()]
    );
  }
  console.log(`متجر ${s.slug || uid}: ${products.length} منتج، ${orders.length} طلبية، ${coupons.length} قسيمة`);
}

// 5) السلات المتروكة
// (تُنسخ بعد المتاجر لأن جدولها يحتاج uid من متجر موجود)
for (const { id: uid } of stores) {
  const carts = await list(`stores/${uid}/carts`).catch(() => []);
  for (const { id: phone, fields: c } of carts) {
    await d1(
      `INSERT INTO carts (uid, phone, name, product_id, product_name, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid, phone) DO UPDATE SET name=excluded.name, updated_at=excluded.updated_at`,
      [uid, esc(phone, 15), esc(c.name, 60), esc(c.productId, 40), esc(c.productName, 100), c.updatedAt || Date.now()]
    );
  }
}

console.log("انتهى النسخ ✅");
