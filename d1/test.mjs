// اختبار صلاحيات D1 على SQLite محلي: node d1/test.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { cleanup, commit, count, get, list, sold, throttle, ADMIN, CART_MS, TRASH_MS } from "../lib/db/core.mjs";

const raw = new DatabaseSync(":memory:");
for (const f of readdirSync(new URL("./migrations/", import.meta.url)).sort())
  raw.exec(readFileSync(new URL("./migrations/" + f, import.meta.url), "utf8"));
const db = {
  prepare: (sql) => ({
    bind: (...a) => {
      const exec = () => ({ meta: { changes: Number(raw.prepare(sql).run(...a).changes) } });
      return {
        first: async () => raw.prepare(sql).get(...a) ?? null,
        all: async () => ({ results: raw.prepare(sql).all(...a) }),
        run: async () => exec(),
        exec,
      };
    },
  }),
  // مثل D1: الأوامر كلها في معاملة واحدة لا يدخل بينها طلب آخر
  batch: async (s) => {
    raw.exec("BEGIN");
    try { const out = s.map((x) => x.exec()); raw.exec("COMMIT"); return out; } catch (e) { raw.exec("ROLLBACK"); throw e; }
  },
};

const A = { uid: "a", emailVerified: true }, B = { uid: "b", emailVerified: true }, admin = { uid: "z", email: ADMIN, emailVerified: true };
const fake = { uid: "y", email: ADMIN, emailVerified: false };
const ok = (p) => p, no = (p) => assert.rejects(p);
const set = (path, data) => ({ type: "set", path, data });
const up = (path, data) => ({ type: "update", path, data });
const del = (path) => ({ type: "delete", path });
const ts = { __ts: true };
const newStore = (uid, slug) => [set(`slugs/${slug}`, { uid }), set(`stores/${uid}`, { name: "s", phone: "0550000000", wilaya: 16, slug, active: true, createdAt: ts })];

await ok(commit(db, A, newStore("a", "shop-a")));
await no(commit(db, B, newStore("b", "shop-a")));
assert.equal((await list(db, admin, "stores")).length, 1);
await no(get(db, null, "stores/a"));
await ok(commit(db, B, newStore("b", "shop-b")));
await no(commit(db, B, [up("stores/a", { name: "x" })]));
await no(commit(db, A, [up("stores/a", { active: false })]));
await no(commit(db, fake, [up("stores/a", { active: false })]));
const product = { name: "p", price: 1000, sale: 0, description: "", image: "", type: "physical" };
await ok(commit(db, A, [set("stores/a/products/p1", product)]));
await no(commit(db, B, [set("stores/a/products/p2", product)]));
await no(commit(db, null, [del("stores/a/products/p1")]));
await ok(commit(db, A, [set("stores/a/config/rates", { home: { 16: 400 }, desk: {} }), set("stores/a/private/couriers", { k: 1 })]));
await no(get(db, B, "stores/a/private/couriers"));
await no(get(db, null, "stores/a/private/couriers"));
await no(list(db, null, "stores/a/orders"));
await no(list(db, B, "stores/a/carts"));
await no(list(db, A, "stores"));
assert.equal((await list(db, admin, "stores")).length, 2);
assert.equal((await list(db, null, "stores/a/products", { limit: 20 }))[0].id, "p1");

const phone = "0661111111";
const order = { productId: "p1", productName: "p", qty: 2, unitPrice: 1000, fee: 400, total: 2400, coupon: "", discount: 0, type: "home", wilaya: 16, commune: "c", name: "n", phone, status: "new", createdAt: ts };
const buy = (id, data = order) => [set(`orderLocks/a_${data.phone}`, { at: ts }), set(`stores/a/orders/${id}`, data), del(`stores/a/carts/${data.phone}`)];
await ok(commit(db, null, [set(`stores/a/carts/${phone}`, { name: "n", phone, productId: "p1", productName: "p", updatedAt: ts })]));
await no(commit(db, null, [del(`stores/a/carts/${phone}`)]));
await no(commit(db, null, buy("o0", { ...order, total: 1 })));
await no(commit(db, null, buy("o0", { ...order, fee: 0, total: 2000 })));
await ok(commit(db, null, buy("o1")));
await no(commit(db, null, [up("stores/a/orders/o1", { status: "cancelled" })]));
await no(commit(db, null, [del("stores/a/orders/o1")]));
assert.equal(await count(db, A, "stores/a/orders", { where: [["status", "==", "new"]] }), 1);
assert.equal((await list(db, A, "stores/a/orders", { order: ["createdAt", "desc"] })).length, 1);
assert.equal((await list(db, A, "stores/a/carts")).length, 0);
await ok(commit(db, A, [up("stores/a/orders/o1", { sending: "ZR" })]));
await no(commit(db, A, [up("stores/a/orders/o1", { sending: "ZR" })]));
await ok(commit(db, A, [up("stores/a/orders/o1", { tracking: "T", sending: { __del: true } })]));

const pay = { uid: "a", store: "s", plan: "شهري", reference: "r", status: "pending", createdAt: ts };
await ok(commit(db, A, [set("payments/x", pay)]));
await no(commit(db, A, [up("payments/x", { status: "approved" })]));
await no(list(db, B, "payments", { where: [["uid", "==", "a"]] }));
await no(get(db, B, "payments/x"));
await no(commit(db, A, [set("platform/payment", { ccp: "1" })]));
await ok(commit(db, admin, [up("payments/x", { status: "approved" }), up("stores/a", { plan: "شهري", planUntil: 1, active: true })]));
await ok(commit(db, admin, [set("platform/payment", { ccp: "1" })]));
// سلة المحذوفات
const entry = (kind, deletedAt = ts) => set(`stores/a/trash/${kind}_p1`, { kind, ref: "p1", item: product, deletedAt });
await no(commit(db, B, [entry("products")]));
await no(commit(db, A, [entry("products", Date.now() + 1e9)]));
await ok(commit(db, A, [entry("products"), del("stores/a/products/p1")]));
await no(list(db, B, "stores/a/trash"));
await no(list(db, null, "stores/a/trash"));
assert.equal((await list(db, A, "stores/a/trash")).length, 1);
await ok(commit(db, A, [set("stores/a/products/p1", product), del("stores/a/trash/products_p1")]));
assert.equal((await list(db, A, "stores/a/trash")).length, 0);
await ok(commit(db, A, [entry("products")], Date.now() - TRASH_MS - 1000));
assert.equal((await list(db, A, "stores/a/trash")).length, 0);
// دمج الحقول: جهازان لا يمسح أحدهما الآخر
const merge = (path, data) => ({ type: "merge", path, data });
const rates = "stores/a/config/rates";
await ok(commit(db, A, [set(rates, { home: { 16: 500, 31: 700 }, desk: {} })]));
await ok(commit(db, A, [merge(rates, { home: { 31: 600 } })]));
await ok(commit(db, A, [merge(rates, { home: { 16: 550 }, desk: { 16: 300 } })]));
assert.deepEqual(await get(db, A, rates), { home: { 16: 550, 31: 600 }, desk: { 16: 300 } });
await ok(commit(db, A, [merge(rates, { home: { 31: { __del: true } } })]));
assert.deepEqual((await get(db, A, rates)).home, { 16: 550 });
await no(commit(db, B, [merge(rates, { home: { 16: 1 } })]));
// قسيمة بنفس الكود لا تُمسح
const create = (path, data) => ({ type: "create", path, data });
await ok(commit(db, A, [create("stores/a/coupons/ABC", { percent: 10, active: true })]));
await assert.rejects(commit(db, A, [create("stores/a/coupons/ABC", { percent: 50, active: true })]), { code: "already-exists" });

// كود الخصم: السيرفر يحسب الخصم ولا يصدق المتصفح
{
  const buyC = (id, extra) => commit(db, null, [set(`stores/a/orders/${id}`, { ...order, phone: "0660000099", coupon: "ABC", discount: 200, total: 2200, ...extra })]);
  await no(buyC("cp0", { discount: 500, total: 1900 }));
  await no(buyC("cp0", { coupon: "NOPE" }));
  await ok(buyC("cp1", {}));
  await ok(commit(db, A, [up("stores/a/coupons/ABC", { active: false })]));
  await no(buyC("cp2", {}));
}

// السعر القديم مقبول 10 دقائق فقط
await ok(commit(db, A, [set("stores/a/products/q", product)]));
const oldOrder = (phone, extra) => [set(`orderLocks/a_${phone}`, { at: ts }), set(`stores/a/orders/n${phone}`, {
  productId: "q", productName: "p", qty: 1, unitPrice: 1000, fee: 550, total: 1550, type: "home", wilaya: 16,
  commune: "c", name: "n", phone, status: "new", createdAt: ts, ...extra,
})];
const t0 = Date.now();
await ok(commit(db, A, [merge("stores/a/products/q", { price: 2000 }), merge(rates, { home: { 16: 900 } })], t0));
await no(get(db, null, "stores/a/history/q"));
await ok(commit(db, null, oldOrder("0660000001"), t0 + 60000));
await ok(commit(db, null, oldOrder("0660000002", { unitPrice: 2000, fee: 900, total: 2900 }), t0 + 60000));
await no(commit(db, null, oldOrder("0660000003", { unitPrice: 500, total: 1050 }), t0 + 60000));
await no(commit(db, null, oldOrder("0660000004"), t0 + 11 * 60000));

// فشل الحفظ لا يُبقي الهاتف محجوزاً
const batch = db.batch;
db.batch = async () => { throw new Error("down"); };
await no(commit(db, null, oldOrder("0660000005", { unitPrice: 2000, fee: 900, total: 2900 }), t0));
db.batch = batch;
await ok(commit(db, null, oldOrder("0660000005", { unitPrice: 2000, fee: 900, total: 2900 }), t0));

// المخزون
await ok(commit(db, A, [up("stores/a/orders/n0660000001", { status: "confirmed" })]));
assert.equal((await sold(db, A, "stores/a/orders")).find((r) => r.id === "q").qty, 1);
await no(sold(db, B, "stores/a/orders"));
await no(sold(db, null, "stores/a/orders"));

// التنظيف
const n = (like) => raw.prepare("SELECT count(*) AS n FROM docs WHERE col LIKE ?").get(like).n;
const orders = n("stores/a/orders");
await cleanup(db, Date.now() + CART_MS + TRASH_MS);
assert.equal(n("orderLocks") + n("stores/%/history") + n("stores/%/carts") + n("stores/%/trash"), 0);
assert.equal(n("stores/a/orders"), orders);

// حساب لم يؤكد بريده: لا يعدل ولا يرى بيانات الزبائن
{
  const un = { uid: "a", emailVerified: false }, code = (c) => (e) => e.code === c;
  await assert.rejects(commit(db, un, [set("stores/a/products/u", product)]), code("email-unverified"));
  await assert.rejects(commit(db, { uid: "new" }, newStore("new", "shop-new")), code("email-unverified"));
  await assert.rejects(list(db, un, "stores/a/orders"), code("permission-denied"));
  await assert.rejects(list(db, un, "stores/a/carts"), code("permission-denied"));
  await assert.rejects(get(db, un, "stores/a/private/couriers"), code("permission-denied"));
  await assert.rejects(count(db, un, "stores/a/orders"), code("permission-denied"));
  await assert.rejects(sold(db, un, "stores/a/orders"), code("permission-denied"));
  assert.ok(await get(db, un, "slugs/shop-a"));
}

// الحماية من الطلبات الوهمية
{
  const { validPhone } = await import("../lib/phone.mjs");
  for (const bad of ["0555555555", "0612345678", "0798765432", "0412345679", "066123456"]) assert.equal(validPhone(bad), false, bad);
  for (const good of ["0661728394", "0550000001", "0770123987"]) assert.equal(validPhone(good), true, good);

  let T = Date.now() + 3600000;
  const S = 1000, MIN = 60 * S, H = 60 * MIN;
  await ok(commit(db, B, [set("stores/b/products/p1", product), set("stores/b/config/rates", { home: { 16: 400 }, desk: {} })], T));
  const events = [];
  const send = (id, ph, at, who = {}, name = "n") => commit(db, null, [set(`orderLocks/b_${ph}`, { at: ts }), set(`stores/b/orders/${id}`, { ...order, phone: ph, name })], at, { ...who, events });
  const doc = (id) => get(db, B, "stores/b/orders/" + id);
  const code = (c) => (e) => e.code === c;
  const of = (type) => events.filter((e) => e.type === type).length;
  const who = (n) => ({ device: "device000000000" + n, ip: "ip" + n });
  const next = () => (T += 48 * H); // فترة نظيفة لكل حالة
  const phone = (n) => "066172" + String(8000 + n);

  // مهلة 30 ثانية: نفس الجهاز، أو نفس IP بجهاز آخر
  await send("c1", phone(1), T, who(1));
  await assert.rejects(send("c2", phone(1), T + 29 * S, who(1)), code("cooldown"));
  await assert.rejects(send("c3", phone(2), T + 29 * S, { device: "device0000000099", ip: "ip1" }), code("cooldown"));
  assert.equal(await doc("c2"), null);
  await send("c5", phone(1), T + 31 * S, who(1));
  assert.equal((await doc("c5")).ip, "ip1");
  next();
  await send("c6", phone(1), T, who(1));
  await assert.rejects(send("c4", phone(3), T + 29 * S, { device: "device0000000001", ip: "ip99" }), code("cooldown"));

  // أكثر من 4 محاولات خلال 5 دقائق (المرفوضة تُحسب): الخامسة محظورة وتنبيه واحد
  next(); events.length = 0;
  for (let n = 0; n < 4; n++) await send("b" + n, phone(10), T + n * 40 * S, who(2));
  assert.equal(of("too-many"), 0);
  await assert.rejects(send("b4", phone(10), T + 4 * 40 * S, who(2)), code("too-many"));
  await assert.rejects(send("b5", phone(10), T + 4.5 * MIN, who(2)), code("too-many"));
  assert.equal(of("too-many"), 1);
  assert.equal((await doc("b0")).attempts, 6);
  await send("b6", phone(10), T + 10 * MIN, who(2));

  // أكثر من 10 طلبيات خلال 12 ساعة
  next(); events.length = 0;
  for (let n = 0; n < 10; n++) await send("h" + n, phone(20), T + n * 10 * MIN, who(3));
  await assert.rejects(send("h10", phone(20), T + 2 * H, who(3)), code("limit"));
  assert.equal(of("limit"), 1);
  assert.equal((await doc("h0")).suspicious, true);
  await send("h11", phone(20), T + 13 * H, who(3));

  // لا سقف يومي: 20 طلبية موزعة على 24 ساعة كلها مقبولة
  next();
  for (let n = 0; n < 20; n++) await send("day" + n, phone(30), T + n * 72 * MIN, who(4));

  // طلبات متزامنة: نفس الجهاز = واحدة فقط
  next();
  let results = await Promise.allSettled(Array.from({ length: 12 }, (_, n) => send("r" + n, phone(40 + n), T, who(5))));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  // نفس الرقم من أجهزة مختلفة: 4 فقط
  next();
  results = await Promise.allSettled(Array.from({ length: 12 }, (_, n) => send("q" + n, phone(60), T + 11 - n, { device: "devq" + n, ip: "ipq" + n })));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 4);
  // عند حد 10 طلبيات لا يمر اثنان معاً
  next();
  for (let n = 0; n < 9; n++) await send("e" + n, phone(70), T + n * 10 * MIN, who(6));
  results = await Promise.allSettled([1, 2, 3].map((n) => send("e1" + n, phone(70), T + 3 * H, { device: "deve" + n, ip: "ipe" + n })));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);

  // طلبية الزبون لا ترافقها أي كتابة أخرى
  next();
  const extra = [set(`stores/b/orders/z1`, { ...order, phone: phone(80) }), set(`stores/b/carts/${phone(80)}`, { name: "n", phone: phone(80), productId: "p1", productName: "p", updatedAt: ts })];
  await assert.rejects(commit(db, null, extra, T, { events }), code("permission-denied"));

  // مشبوهة: نفس الجهاز بأرقام مختلفة، ونفس الرقم بأسماء مختلفة
  next(); events.length = 0;
  await send("d1", "0661728391", T, who(7));
  await send("d2", "0661728392", T + 40 * S, who(7));
  assert.equal((await doc("d1")).suspicious, true);
  assert.ok(of("suspicious") >= 1);
  await send("n1", "0770123987", T, {}, "ali");
  await send("n2", "0770123987", T + S, {}, "omar");
  assert.match((await doc("n1")).reason, /بأسماء/);

  // الحظر بالرقم أو الجهاز أو IP ثم إلغاؤه
  next();
  const banned = "0550112233";
  await ok(commit(db, B, [set(`stores/b/blocked/${banned}`, { phone: banned, devices: ["device0000000009"], ips: ["ip-bad"] })]));
  await assert.rejects(send("k1", banned, T), code("blocked"));
  await assert.rejects(send("k2", phone(90), T + MIN, { device: "device0000000009", ip: "x" }), code("blocked"));
  await assert.rejects(send("k3", phone(91), T + 2 * MIN, { device: "devicefresh00001", ip: "ip-bad" }), code("blocked"));
  await assert.rejects(list(db, null, "stores/b/blocked"));
  await assert.rejects(commit(db, A, [del(`stores/b/blocked/${banned}`)]));
  await assert.rejects(commit(db, null, [del(`stores/b/blocked/${banned}`)]));
  await ok(commit(db, B, [del(`stores/b/blocked/${banned}`)]));
  await send("k4", banned, T + 10 * MIN, { device: "device0000000009", ip: "ip-bad" });
  // الحظر في متجر لا يؤثر على متجر آخر
  await ok(commit(db, B, [set(`stores/b/blocked/${banned}`, { phone: banned, devices: [], ips: [] })]));
  await ok(commit(db, A, [set("stores/a/products/s", product), set("stores/a/config/rates", { home: { 16: 400 }, desk: {} })], T));
  await ok(commit(db, null, [set("stores/a/orders/other", { ...order, productId: "s", phone: banned })], T + 20 * MIN, { events }));

  // عداد الكتابات المجهولة مشترك في القاعدة: 60 في 10 دقائق
  next();
  for (let n = 0; n < 60; n++) await throttle(db, "ip-t", T + n);
  await assert.rejects(throttle(db, "ip-t", T + 61), code("too-many"));
  await throttle(db, "ip-u", T);
  await throttle(db, "ip-t", T + 11 * MIN);

  const { clientIp } = await import("../lib/db/client.mjs");
  const req = (h) => new Request("https://x.dz", { headers: h });
  assert.equal(clientIp(req({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" })), "1.1.1.1");
  assert.equal(clientIp(req({ "cf-connecting-ip": "2a06:98c0:3600::103", "x-client-ip": "2.2.2.2" })), "2.2.2.2");
  assert.equal(clientIp(req({ "cf-connecting-ip": "2a06:98c0:3600::103" })), "");
  const { ipHashOf } = await import("../lib/db/client.mjs");
  const ua = (a) => ipHashOf(req({ "cf-connecting-ip": "1.1.1.1", "user-agent": a }));
  assert.equal(await ua("a"), await ua("b")); // تغيير المتصفح لا يغير بصمة IP

  const { sheetRow, SHEET_URL } = await import("../lib/notify.mjs");
  assert.equal(sheetRow("x", { ...order, name: "=1+1", createdAt: T })[1], "'=1+1");
  assert.ok(SHEET_URL.test("https://script.google.com/macros/s/" + "A".repeat(60) + "/exec"));
  assert.ok(!SHEET_URL.test("https://evil.dz/macros/s/" + "A".repeat(60) + "/exec"));
}

console.log("كل اختبارات الصلاحيات نجحت ✅");

// صور Cloudinary: لا تُمسح إلا إذا لم تبق مستعملة
const { removeImages } = await import("../lib/db/images.mjs");
const img = (n) => `https://res.cloudinary.com/fg2l6id0/image/upload/v1/${n}.webp`;
const destroyed = [];
globalThis.fetch = async (_u, o) => { destroyed.push(o.body.get("public_id")); return Response.json({ result: "ok" }); };
const env = { DB: db, CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" };
const later = () => removeImages(env, Date.now() + TRASH_MS + 1000);
await ok(commit(db, A, [set("stores/a/products/i1", { ...product, image: img("oldimage01") })]));
await ok(commit(db, A, [set("stores/a/products/i2", { ...product, image: img("sharedimg1") })]));
await ok(commit(db, A, [set("stores/a/products/i3", { ...product, image: img("sharedimg1") })]));
await ok(commit(db, A, [set("stores/a/uploads/orphanimg1", { url: img("orphanimg1"), at: ts }), set("stores/a/uploads/newimage01", { url: img("newimage01"), at: ts })]));
await ok(commit(db, A, [merge("stores/a/products/i1", { image: img("newimage01") }), merge("stores/a/products/i2", { image: "" })]));
await removeImages(env);
assert.deepEqual(destroyed, []);
await later();
assert.deepEqual(destroyed.sort(), ["oldimage01", "orphanimg1"]);
// في السلة تبقى، وبعد المسح النهائي تُمسح
destroyed.length = 0;
const gone = Date.now() - TRASH_MS - 1000;
await ok(commit(db, A, [set("stores/a/trash/products_i1", { kind: "products", ref: "i1", item: { ...product, image: img("newimage01") }, deletedAt: ts }), del("stores/a/products/i1")]));
await later();
assert.deepEqual(destroyed, []);
await ok(commit(db, A, [set("stores/a/trash/products_x", { kind: "products", ref: "x", item: { image: img("expired001") }, deletedAt: ts })], gone));
await cleanup(db, Date.now() + TRASH_MS + 1000);
await removeImages(env, Date.now() + 10 * 24 * 60 * 60 * 1000);
assert.deepEqual(destroyed.sort(), ["expired001", "newimage01"]);
console.log("الصور ✅");

// تيليغرام وجوجل شيت وشركة التوصيل بردود وهمية (ليست تجربة على الخدمات الحقيقية)
{
  const { notify, handleTelegram, dailyReports } = await import("../lib/notify.mjs");
  const { handleShip } = await import("../lib/ship.mjs");
  let calls = [], verified = true;
  globalThis.fetch = async (url, o = {}) => {
    const body = o.body ? JSON.parse(o.body) : null;
    calls.push({ url: String(url), body });
    if (String(url).includes("accounts:lookup")) return Response.json({ users: [{ localId: "a", emailVerified: verified }] });
    if (String(url).endsWith("/getUpdates")) return Response.json({ ok: true, result: [{ message: { chat: { id: 7 } } }] });
    if (String(url).startsWith("https://script.google.com")) return new Response("ok");
    if (String(url).includes("/add_colis")) return Response.json({ Colis: [{ MessageRetour: "Good", Tracking: "TRK1" }] });
    return Response.json({ ok: true });
  };
  const sheet = "https://script.google.com/macros/s/" + "A".repeat(60) + "/exec";
  await ok(commit(db, A, [set("stores/a/private/sheets", { url: sheet, key: "secret1" })]));
  const token = "123456:" + "A".repeat(35);
  await ok(commit(db, A, [set("stores/a/private/telegram", { token, chat: "7", report: "9" })]));
  const nenv = { DB: db };
  await notify(nenv, [{ type: "too-many", uid: "a", phone: "0661728394", count: 5 }, { type: "limit", uid: "a", phone: "0661728394", count: 10 }]);
  assert.equal(calls.filter((c) => c.url.includes("bot" + token + "/sendMessage") && c.body.chat_id === "7").length, 2);
  calls = [];
  await notify(nenv, [{ type: "order", uid: "a", id: "o", order: { ...order, createdAt: Date.now() } }]);
  assert.ok(calls[0].url.endsWith("/sendMessage"));
  assert.equal(calls[1].url, sheet);
  assert.equal(calls[1].body.key, "secret1");
  assert.equal(calls[1].body.row.length, 10);
  assert.equal((await get(db, A, "stores/a/private/notifyStatus")).sheets.ok, true);
  calls = [];
  await dailyReports(nenv, Date.UTC(2027, 0, 2, 8, 17)); // 09:17 بالجزائر
  assert.equal(calls.length, 1);
  await dailyReports(nenv, Date.UTC(2027, 0, 2, 8, 22));
  await dailyReports(nenv, Date.UTC(2027, 0, 2, 10, 17));
  assert.equal(calls.length, 1);
  // أكثر من دفعة في نفس الساعة: يأخذ الباقي في التشغيل التالي
  const put = raw.prepare("INSERT INTO docs VALUES (?, ?, ?)");
  for (let i = 0; i < 20; i++) put.run(`stores/r${i}/private/telegram`, `stores/r${i}/private`, JSON.stringify({ token, chat: "7", report: "9" }));
  calls = [];
  for (const m of [2, 7, 12, 17]) await dailyReports(nenv, Date.UTC(2027, 0, 3, 8, m));
  assert.equal(calls.length, 21);
  raw.prepare("DELETE FROM docs WHERE path LIKE 'stores/r%/private/%'").run();
  await ok(commit(db, A, [{ type: "merge", path: "stores/a/private/telegram", data: { on: false } }]));
  calls = [];
  await notify(nenv, [{ type: "limit", uid: "a", phone: "0661728394", count: 10 }]);
  assert.equal(calls.length, 0);

  const req = (token, body) => new Request("https://x.dz", { method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify(body) });
  const env = { DB: db };
  const ship = { courier: "none", keys: {} };
  verified = false;
  assert.match((await (await handleShip(req("u1", ship), env)).json()).error, /أكد بريدك/);
  assert.match((await (await handleTelegram(req("u2", { action: "status" }), nenv)).json()).error, /أكد بريدك/);
  verified = true;
  assert.match((await (await handleShip(req("u3", ship), env)).json()).error, /إعدادات الشركة/);
  assert.equal((await (await handleTelegram(req("u4", { action: "find", token }), nenv)).json()).chat, "7");
  assert.equal((await (await handleTelegram(req("u8", { action: "test", token, chat: "7" }), nenv)).json()).ok, true);
  assert.equal((await (await handleTelegram(req("u9", { action: "sheet", url: sheet, key: "secret1" }), nenv)).json()).ok, true);
  assert.match((await (await handleTelegram(req("u10", { action: "find", token: "../x" }), nenv)).json()).error, /رمز البوت/);
  const { couriers } = await import("../lib/couriers.mjs");
  const name = Object.keys(couriers).find((n) => couriers[n].api === "procolis");
  // بلا حجز في القاعدة لا يخرج أي طلب للشركة
  const job = { courier: name, keys: { id: "i", token: "t" }, order: { ...order, reference: "r1" } };
  assert.match((await (await handleShip(req("u6", job), env)).json()).error, /قيد الإرسال/);
  raw.prepare("INSERT INTO docs VALUES ('stores/a/orders/r1', 'stores/a/orders', ?)").run(JSON.stringify({ status: "confirmed", sending: name }));
  const sent = await (await handleShip(req("u5", job), env)).json();
  assert.match((await (await handleShip(req("u7", job), env)).json()).error, /قيد الإرسال/);
  raw.prepare("DELETE FROM docs WHERE path = 'stores/a/orders/r1'").run();
  assert.equal(sent.tracking, "TRK1");
  console.log("التكاملات (بردود وهمية) ✅");
}

// القسائم بمبلغ ثابت، الألوان والمقاسات، عروض الكمية
{
  const code = (c) => (e) => e.code === c;
  await ok(commit(db, B, [set("stores/b/products/v", { ...product, colors: ["أحمر", "أزرق"], sizes: ["M"], offers: [{ qty: 3, price: 2500 }] })]));
  for (const bad of [{ colors: ["x", "x"] }, { sizes: [""] }, { offers: [{ qty: 1, price: 5 }] }, { offers: [{ qty: 2, price: -1 }] }, { offers: [{ qty: 2, price: 5 }, { qty: 2, price: 6 }] }])
    await no(commit(db, B, [set("stores/b/products/bad", { ...product, ...bad })]));
  await ok(commit(db, B, [create("stores/b/coupons/FIX", { amount: 300, active: true }), create("stores/b/coupons/HUGE", { amount: 999999, active: true })]));
  for (const bad of [{ percent: 95, active: true }, { amount: -5, active: true }, { percent: 10, amount: 10, active: true }, { percent: "10", active: true }, { active: true }])
    await no(commit(db, B, [create("stores/b/coupons/BAD", bad)]));
  let n = 0;
  const T = Date.now() + 30 * 24 * 3600000;
  const buy = (extra) => commit(db, null, [set(`stores/b/orders/v${n}`, { ...order, productId: "v", qty: 1, unitPrice: 1000, fee: 400, total: 1400, color: "أحمر", size: "M", phone: "066171" + String(2000 + n), ...extra })], T + 48 * 3600000 * ++n);
  await no(buy({ color: "أخضر" }));
  await no(buy({ color: undefined }));
  await no(buy({ size: "XXL" }));
  // خانة مخفية في صفحة الهبوط
  await no(buy({ color: undefined }));
  await ok(commit(db, B, [set("stores/b/pages/v", { hideColor: "1" })]));
  await ok(buy({ color: undefined }));
  await no(buy({ color: "x" }));
  await no(buy({ size: undefined }));
  await ok(commit(db, B, [del("stores/b/pages/v")]));
  await ok(buy({}));
  await no(buy({ qty: 3, total: 3400 })); // العرض إلزامي: لا يقبل السعر العادي
  await ok(buy({ qty: 3, total: 2900 }));
  await ok(buy({ coupon: "FIX", discount: 300, total: 1100 }));
  await no(buy({ coupon: "FIX", discount: 500, total: 900 }));
  await ok(buy({ coupon: "HUGE", discount: 1000, total: 400 })); // لا ينزل تحت ثمن التوصيل
  await no(buy({ unitPrice: 1, total: 401 }));
  await no(buy({ fee: -400, total: 600 }));
}

// حماية الطلبيات بعد وصولها
{
  const code = (c) => (e) => e.code === c;
  const id = (await list(db, B, "stores/b/orders")).find((o) => o.data.status === "new").id, path = "stores/b/orders/" + id;
  const first = await get(db, B, path);
  for (const patch of [{ total: 1 }, { unitPrice: 1 }, { fee: 0 }, { qty: 9 }, { phone: "0661728394" }, { createdAt: 1 }, { statusBy: "courier" }, { syncedAt: 0 }])
    await no(commit(db, B, [up(path, patch)]));
  await no(commit(db, B, [set(path, { ...first, total: 5 })]));
  await no(commit(db, B, [set("stores/b/orders/forged", first)]));
  await assert.rejects(commit(db, B, [up(path, { status: "delivered" })]), code("invalid-status"));
  await assert.rejects(commit(db, B, [up(path, { status: "paid" })]), code("invalid-status"));
  await ok(commit(db, B, [up(path, { status: "confirmed" })]));
  await ok(commit(db, B, [up(path, { status: "delivered" })]));
  await assert.rejects(commit(db, B, [up(path, { status: "new" })]), code("invalid-status"));
  // السلة: نسخة طبق الأصل فقط، ثم استرجاع كما كانت
  const item = await get(db, B, path);
  const bin = (it) => set(`stores/b/trash/orders_${id}`, { kind: "orders", ref: id, item: it, deletedAt: ts });
  await no(commit(db, B, [bin({ ...item, total: 999999 }), del(path)]));
  await no(commit(db, B, [bin(item)]));
  await ok(commit(db, B, [bin(item), del(path)]));
  await no(commit(db, B, [up(`stores/b/trash/orders_${id}`, { item: { ...item, total: 7 } })]));
  await no(commit(db, B, [set(path, { ...item, total: 7 }), del(`stores/b/trash/orders_${id}`)]));
  await no(commit(db, B, [set(path, item)]));
  await ok(commit(db, B, [set(path, item), del(`stores/b/trash/orders_${id}`)]));
}

// ترقيم الصفحات: طلبيتان بنفس الوقت لا تضيع إحداهما
{
  for (let i = 0; i < 7; i++) raw.prepare("INSERT INTO docs VALUES (?, 'stores/c/orders', ?)").run(`stores/c/orders/p${i}`, JSON.stringify({ createdAt: i < 5 ? 1000 : 2000 }));
  const C = { uid: "c", emailVerified: true }, seen = [];
  let after;
  for (;;) {
    const page = await list(db, C, "stores/c/orders", { order: ["createdAt", "desc"], limit: 2, ...(after && { after }) });
    if (!page.length) break;
    seen.push(...page.map((o) => o.id));
    after = [page.at(-1).data.createdAt, page.at(-1).id];
  }
  assert.deepEqual(seen, ["p6", "p5", "p4", "p3", "p2", "p1", "p0"]);
  raw.prepare("DELETE FROM docs WHERE col = 'stores/c/orders'").run();
  console.log("القسائم والعروض وحماية الطلبيات والترقيم ✅");
}

// التتبع والمزامنة و Webhook بردود وهمية
{
  const { track, french } = await import("../lib/track.mjs");
  const { handleTrack, handleWebhook, syncDue, trackingsIn } = await import("../lib/sync.mjs");
  const { report } = await import("../lib/report.js");
  let reply, calls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes("accounts:lookup")) return Response.json({ users: [{ localId: "s", emailVerified: true }] });
    calls++;
    return reply(String(url));
  };
  assert.equal(french("Livré"), "delivered");
  assert.equal(french("Sorti en livraison"), "shipping");
  assert.equal(french("Retourné au vendeur"), "returned");
  assert.equal(french("En préparation"), null);
  assert.equal(french("كلام غير معروف"), null);

  const k = { id: "i", token: "t" };
  reply = () => Response.json({ data: [{ date_status: "2025-11-23 09:15:00", status: "Sorti en livraison", center_name: "Bab Ezzouar" }, { date_status: "2025-11-21 10:00:00", status: "En préparation" }] });
  assert.deepEqual([(await track("Yalidine", k, "y")).status, (await track("Yalidine", k, "y")).place], ["shipping", "Bab Ezzouar"]);
  reply = () => Response.json({ N1: { activity: [{ event_key: "upload", date: "2026-10-20 10:00:00" }, { event_key: "livre", event: "Delivered", date: "2026-10-21 16:20:00" }, { event_key: "mise_a_jour", date: "2026-10-22 10:00:00" }] } });
  assert.equal((await track("NOEST", k, "N1")).status, "delivered");
  reply = () => Response.json({ currentStation: "Oran", activity: [{ date: "2025-10-20", time: "16:20:00", status: "return_in_transit" }, { date: "2025-10-20", time: "11:45:00", status: "attempt_delivery" }] });
  const eco = await track("DHD", k, "E1");
  assert.deepEqual([eco.status, eco.place], ["returned", "Oran"]);
  reply = () => Response.json({ Colis: [{ Tracking: "Z1", Situation: "Livré", Wilaya: "Alger" }] });
  assert.equal((await track("ZR Express", k, "Z1")).status, "delivered");
  reply = () => Response.json({ list: { results: [{ display_id: "M1", status: 41, commune_name: "Alger Centre" }] } });
  assert.equal((await track("Maystro", k, "M1")).status, "delivered");

  const S = { uid: "s", emailVerified: true };
  raw.prepare("INSERT INTO docs VALUES ('stores/s/private/couriers', 'stores/s/private', ?)").run(JSON.stringify({ Yalidine: k }));
  const token = "a".repeat(32), secret = "shh";
  await ok(commit(db, S, [set("stores/s/private/webhook", { token, secret })]));
  const add = (id, status) => raw.prepare("INSERT INTO docs VALUES (?, 'stores/s/orders', ?)").run(`stores/s/orders/${id}`,
    JSON.stringify({ status, tracking: "yal-" + id, courier: "Yalidine", total: 1400, fee: 400, qty: 1, productId: "p", createdAt: Date.now() }));
  const state = (id) => get(db, S, "stores/s/orders/" + id);
  const say = (label) => { reply = () => Response.json({ data: [{ date_status: "2026-12-01 10:00:00", status: label }] }); };
  const money = async () => report((await list(db, S, "stores/s/orders")).map((o) => ({ ...o.data, at: Date.now() })), [], { items: { p: { cost: 100 } } }, 30);
  add("1", "shipping"); add("2", "shipping"); add("3", "cancelled");
  say("Livré");
  await syncDue({ DB: db });
  assert.equal((await state("1")).status, "delivered");
  assert.equal((await state("3")).status, "cancelled");
  const before = await money();
  assert.deepEqual([before.sales, before.net, before.pending], [2000, 1800, 0]);
  calls = 0;
  await syncDue({ DB: db });
  assert.equal(calls, 0); // المسلّمة لا تُفحص ثانية
  say("Retourné au vendeur");
  const { apply } = await import("../lib/sync.mjs");
  assert.equal(await apply(db, "stores/s/orders/1", "yal-1", { status: "returned", label: "", place: "" }, 1), false);
  assert.deepEqual((await money()).sales, 2000);

  const post = (body, headers = {}, t = token) => new Request("https://x/api/webhook/s/" + t, { method: "POST", headers, body });
  const sign = async (body) => Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), new TextEncoder().encode(body))), (b) => b.toString(16).padStart(2, "0")).join("");
  const hook = async (req) => { const waits = []; const res = await handleWebhook(req, { DB: db }, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); return res; };
  add("4", "shipping");
  const body = JSON.stringify({ events: [{ data: { tracking: "yal-4", status: "Livré" } }] });
  assert.equal((await hook(post(body, {}, "b".repeat(32)))).status, 401);
  assert.equal((await hook(post(body, { "x-yalidine-signature": "0".repeat(64) }))).status, 401);
  // إشعار يدعي التسليم والشركة تقول "في الطريق": لا نصدق الإشعار
  say("Sortie en livraison");
  assert.equal((await hook(post(body))).status, 200);
  assert.equal((await state("4")).status, "shipping");
  say("Livré");
  assert.equal((await hook(post(body, { "x-yalidine-signature": await sign(body) }))).status, 200);
  assert.equal((await state("4")).status, "delivered");
  calls = 0;
  await hook(post(body));
  assert.equal(calls, 0); // تكرار الإشعار لا يفعل شيئاً
  const crc = await hook(new Request(`https://x/api/webhook/s/${token}?subscribe=1&crc_token=abc123`));
  assert.equal(await crc.text(), "abc123");
  assert.deepEqual([...trackingsIn({ a: [{ Tracking: "x" }, { display_id: 5 }] })], ["x", "5"]);

  add("5", "confirmed");
  say("Annulé");
  const out = await (await handleTrack(new Request("https://x/api/track", { method: "POST", headers: { authorization: "Bearer tr" }, body: JSON.stringify({ id: "5" }) }), { DB: db })).json();
  assert.equal(out.status, "cancelled");
  add("6", "shipping");
  reply = () => new Response("down", { status: 500 });
  await syncDue({ DB: db });
  assert.equal((await state("6")).status, "shipping");
  console.log("التتبع والمزامنة و Webhook (بردود وهمية) ✅");
}

// خريطة الموقع وعناوين المتاجر
{
  const { sitemapXml, pageMeta } = await import("../lib/seo.mjs");
  const xml = await sitemapXml(db);
  assert.match(xml, /homezezylife\.comni\.site\/s\/shop-b<\/loc>/);
  assert.match(xml, /\/s\/shop-b\/p\/v<\/loc>/);
  assert.ok(!xml.includes("dashboard"));
  const meta = await pageMeta(db, "/s/shop-b/p/v");
  assert.match(meta.title, /homez ezy life$/);
  assert.equal(meta.url, "https://homezezylife.comni.site/s/shop-b/p/v");
  assert.equal(await pageMeta(db, "/s/nothing-here"), null);
  console.log("SEO ✅");
}

// التوصيل المجاني، CAPI، التغليف والإعلانات اليومية
{
  const { enqueue, flush, afterCommit, sha256 } = await import("../lib/capi.mjs");
  const { report } = await import("../lib/report.js");
  const C = { uid: "c", emailVerified: true };
  await ok(commit(db, C, newStore("c", "shop-c")));
  await ok(commit(db, C, [
    set("stores/c/products/p1", { ...product, offers: [{ qty: 2, price: 1800, free: true }] }),
    set("stores/c/config/rates", { home: { 16: 400 }, desk: {} }),
    set("stores/c/config/pixels", { facebook: "1234567", tiktok: "ABCDEFGHIJ12" }),
    set("stores/c/private/capi", { fbToken: "fb", ttToken: "tt", purchaseOn: "confirmed" }),
  ]));
  await no(commit(db, C, [set("stores/c/products/p2", { ...product, offers: [{ qty: 2, price: 1800, free: false }] })]));
  const free = { ...order, total: 1800, fee: 0, freeFee: 400, phone: "0662222222" };
  const send = (id, data, ip) => commit(db, null, [set("stores/c/orders/" + id, data)], Date.now(), { ip, device: "" });
  await no(send("f0", { ...free, fee: 400, total: 2200, freeFee: undefined }, "h0")); // العرض مجاني: لا يدفع الزبون
  await no(send("f0", { ...free, freeFee: 1 }, "h1"));
  await no(send("f0", { ...free, qty: 1, total: 1000 }, "h2")); // لا توصيل مجاني بلا عرض
  const events = [];
  await ok(commit(db, null, [set("stores/c/orders/f1", free)], Date.now(), { ip: "h3", device: "", events }));

  let sent = [], fail = false;
  globalThis.fetch = async (url, init) => {
    sent.push({ url: String(url), body: JSON.parse(init.body), headers: init.headers });
    if (fail) return new Response('{"error":{"message":"bad token"}}', { status: 400 });
    return new Response('{"code":0}', { status: 200 });
  };
  const queued = () => raw.prepare("SELECT count(*) AS n FROM docs WHERE col = 'capi'").get().n;
  await afterCommit(db, { events, writes: [], user: null, meta: { ip: "1.2.3.4", ua: "UA", track: { url: "https://x/s/shop-c", fbp: "fb.1.1.1" } } });
  assert.equal(queued(), 1);
  assert.equal(sent.length, 0); // ينتظر التأكيد
  await ok(commit(db, C, [up("stores/c/orders/f1", { status: "confirmed" })]));
  fail = true;
  await afterCommit(db, { events: [], writes: [up("stores/c/orders/f1", {})], user: C, meta: {} });
  assert.equal(sent.length, 2);
  assert.equal(queued(), 1); // فشل: يبقى لإعادة المحاولة
  assert.equal((await get(db, C, "stores/c/private/capiStatus")).facebook.ok, false);
  await no(get(db, null, "stores/c/private/capi"));
  fail = false; sent = [];
  await flush(db, "c"); // قبل موعد المحاولة
  assert.equal(sent.length, 0);
  await flush(db, undefined, Date.now() + 6 * 60000);
  assert.equal(sent.length, 2);
  assert.equal(queued(), 0);
  const fb = sent.find((x) => x.url.includes("facebook")).body.data[0];
  assert.deepEqual([fb.event_name, fb.event_id, fb.custom_data.value, fb.user_data.client_ip_address], ["Purchase", "f1", 1800, "1.2.3.4"]);
  assert.equal(fb.user_data.ph[0], await sha256("213662222222"));
  const tt = sent.find((x) => x.url.includes("tiktok"));
  assert.equal(tt.headers["Access-Token"], "tt");
  assert.equal(tt.body.data[0].event_id, "f1");
  await flush(db, undefined, Date.now() + 60 * 60000);
  assert.equal(sent.length, 2); // لا إعادة إرسال
  await enqueue(db, { uid: "a", id: "none", order: free }); // متجر بلا مفاتيح
  assert.equal(queued(), 0);

  const rows = [{ ...free, status: "delivered", at: Date.now(), productId: "p1" }, { ...free, status: "returned", at: Date.now(), productId: "p1" }];
  const r = report(rows, [{ id: "p1", name: "p" }], { items: { p1: { cost: 500 } }, packaging: 50, adsDaily: 100, ads: 9000, returnFee: 200 }, 7);
  assert.deepEqual([r.sales, r.packaging, r.ads, r.net], [1400, 100, 700, 1400 - 1000 - 200 - 700 - 100]);
  console.log("التوصيل المجاني و CAPI والربح ✅");
}

// تحليلات الولايات
{
  const { wilayaReport } = await import("../lib/report.js");
  const o = (wilaya, status, extra) => ({ wilaya, status, productId: "p1", qty: 1, total: 1400, fee: 400, type: "home", at: Date.now(), ...extra });
  const r = wilayaReport([o(16, "delivered"), o(16, "returned"), o(16, "cancelled"), o(35, "new"), o(0, "new", { type: "digital" })],
    [{ id: "p1", name: "p" }], { items: { p1: { cost: 500 } }, returnFee: 200, ads: 9000 }, 7);
  assert.equal(r.total, 3);
  assert.deepEqual(r.rows[16], { n: 2, ok: 1, back: 1, net: 300, missing: 0 });
  assert.equal(r.rows[35].n, 1);
  console.log("تحليلات الولايات ✅");
}

// أرقام الرئيسية الجديدة والتحديثات المعلّقة
{
  const assert = (await import("node:assert")).strict;
  const { homeStats, change } = await import("../lib/homeStats.js");
  const { featureOn } = await import("../lib/features.js");
  const now = new Date(2027, 0, 14, 15).getTime(), day = 86400000;
  const o = (ago, phone) => ({ at: now - ago * day, phone, productId: "p", productName: "x", qty: 1, total: 1000, fee: 0, status: "delivered" });
  const s = homeStats([o(0, "a"), o(1, "a"), o(8, "b")], [], { items: { p: { cost: 400 } } }, now);
  assert.equal(s.net, 1200);
  assert.equal(s.netChange, 100);
  assert.equal(s.orders, 2);
  assert.equal(s.customers, 1);
  assert.equal(s.days.length, 7);
  assert.equal(s.days[6].value, 600);
  assert.equal(change(5, 0), null);
  assert.equal(featureOn("home2", false, {}), true);
  assert.equal(featureOn("home2", true, { home2: false }), true);
  console.log("home2 + features ok");
}

// إصدارات التطبيق
{
  const assert = (await import("node:assert")).strict;
  const { newest, parseTag, downloadUrl } = await import("../lib/appUpdate.js");
  assert.equal(newest(["app-9", "app-14", "homez-20"], "app").number, 14);
  assert.equal(newest(["app-9"], "homez"), null);
  assert.equal(parseTag("app-1x"), null);
  assert.ok(downloadUrl(parseTag("homez-3")).endsWith("/homez-3/homez.apk"));
  console.log("app update ok");
}

// إصلاحات التدقيق: بيانات المتجر، إعدادات مقيدة، وتشفير المفاتيح
{
  const { setKey } = await import("../lib/db/seal.mjs");
  const { readDoc } = await import("../lib/db/core.mjs");
  await no(get(db, B, "stores/a"));
  assert.equal((await get(db, A, "stores/a")).slug, "shop-a");
  assert.equal((await get(db, admin, "stores/a")).slug, "shop-a");
  await no(commit(db, A, [set("stores/a/config/rates", { home: { 99: 1 }, desk: {} })]));
  await no(commit(db, A, [set("stores/a/config/pixels", { other: "x" })]));
  await no(commit(db, A, [set("stores/a/config/design", { x: { y: 1 } })]));
  await no(commit(db, A, [set("stores/a/config/anything", {})]));
  setKey("test-key");
  const path = "stores/a/private/couriers", keys = { Yalidine: { id: "my-id", token: "my-token" }, _auto: { on: true, courier: "Yalidine" } };
  await ok(commit(db, A, [set(path, keys)]));
  const stored = raw.prepare("SELECT data FROM docs WHERE path = ?").get(path).data;
  assert.ok(!stored.includes("my-token") && !stored.includes("my-id"));
  assert.deepEqual(await readDoc(db, path), keys);
  assert.deepEqual(await get(db, A, path), keys);
  await ok(commit(db, A, [{ type: "merge", path, data: { _auto: { on: false } } }]));
  assert.equal((await readDoc(db, path)).Yalidine.token, "my-token");
  const { translate } = await import("../lib/i18n.js");
  const page = readFileSync(new URL("../components/Integrations.js", import.meta.url), "utf8");
  for (const [, a, b] of page.slice(page.indexOf("async function call(")).matchAll(/"([^"\n]*[\u0600-\u06ff][^"\n]*)"|>([^<>{}"]*[\u0600-\u06ff][^<>{}]*)</g))
    for (const lang of ["en", "fr"]) assert.notEqual(translate((a ?? b).trim(), lang), (a ?? b).trim(), a ?? b);
  console.log("audit fixes ok");
}

// صور الإشهار في صفحة الهبوط
{
  const { themeOf } = await import("../lib/theme.js");
  const img = (n) => `https://res.cloudinary.com/fg2l6id0/image/upload/v1/${n}.webp#1080x1350`;
  const queued = () => raw.prepare("SELECT count(*) AS n FROM docs WHERE col = 'garbage' AND data LIKE '%gallery0%'").get().n;
  const many = Array.from({ length: 60 }, (_, i) => img("gallery0" + (100 + i))).join("\n");
  await ok(commit(db, A, [set("stores/a/pages/g1", { headline: "", gallery: many })]));
  await no(commit(db, A, [set("stores/a/pages/g1", { gallery: "https://evil.example/x.webp" })]));
  await ok(commit(db, A, [merge("stores/a/pages/g1", { gallery: img("gallery0100") })]));
  assert.equal(queued(), 59);
  const order = themeOf({ order: "image,name,form,note" }).order.split(",");
  assert.ok(order.indexOf("gallery") === order.indexOf("form") - 1);
  console.log("gallery ok");
}
