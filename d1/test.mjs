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
assert.equal(await get(db, null, "stores/b"), null);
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
  const { notify, handleTelegram } = await import("../lib/notify.mjs");
  const { handleShip } = await import("../lib/ship.mjs");
  let calls = [], verified = true;
  globalThis.fetch = async (url, o = {}) => {
    const body = o.body ? JSON.parse(o.body) : null;
    calls.push({ url: String(url), body });
    if (String(url).includes("accounts:lookup")) return Response.json({ users: [{ localId: "a", emailVerified: verified }] });
    if (String(url).endsWith("/getMe")) return Response.json({ result: { username: "bot" } });
    if (String(url).endsWith("/getUpdates")) return Response.json({ result: [] });
    if (String(url).includes("/add_colis")) return Response.json({ Colis: [{ MessageRetour: "Good", Tracking: "TRK1" }] });
    return Response.json({ ok: true });
  };
  const sheet = "https://script.google.com/macros/s/" + "A".repeat(60) + "/exec";
  await ok(commit(db, A, [set("stores/a/private/sheets", { url: sheet, key: "secret1" })]));
  raw.prepare("INSERT OR REPLACE INTO docs VALUES (?, ?, ?)").run("stores/a/private/telegram", "stores/a/private", '{"chat":7}');
  const nenv = { DB: db, TELEGRAM_BOT_TOKEN: "t" };
  await notify(nenv, [{ type: "too-many", uid: "a", phone: "0661728394", count: 5 }, { type: "limit", uid: "a", phone: "0661728394", count: 10 }]);
  assert.equal(calls.filter((c) => c.url.includes("sendMessage") && c.body.chat_id === 7).length, 2);
  calls = [];
  await notify(nenv, [{ type: "order", uid: "a", id: "o", order: { ...order, createdAt: Date.now() } }]);
  assert.equal(calls[0].url, sheet);
  assert.equal(calls[0].body.key, "secret1");
  assert.equal(calls[0].body.row.length, 10);

  const req = (token, body) => new Request("https://x.dz", { method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify(body) });
  const ship = { courier: "none", keys: {} };
  verified = false;
  assert.match((await (await handleShip(req("u1", ship))).json()).error, /أكد بريدك/);
  assert.match((await (await handleTelegram(req("u2", { action: "status" }), nenv)).json()).error, /أكد بريدك/);
  verified = true;
  assert.match((await (await handleShip(req("u3", ship))).json()).error, /إعدادات الشركة/);
  assert.equal((await (await handleTelegram(req("u4", { action: "status" }), nenv)).json()).linked, true);
  const { couriers } = await import("../lib/couriers.mjs");
  const name = Object.keys(couriers).find((n) => couriers[n].api === "procolis");
  const sent = await (await handleShip(req("u5", { courier: name, keys: { id: "i", token: "t" }, order: { ...order, reference: "r1" } }))).json();
  assert.equal(sent.tracking, "TRK1");
  console.log("التكاملات (بردود وهمية) ✅");
}
