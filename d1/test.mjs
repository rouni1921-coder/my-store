// اختبار صلاحيات D1 على SQLite محلي: node d1/test.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { cleanup, commit, count, get, list, sold, ADMIN, CART_MS, TRASH_MS } from "../lib/db/core.mjs";

const raw = new DatabaseSync(":memory:");
raw.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const db = {
  prepare: (sql) => ({
    bind: (...a) => ({
      first: async () => raw.prepare(sql).get(...a) ?? null,
      all: async () => ({ results: raw.prepare(sql).all(...a) }),
      run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...a).changes) } }),
    }),
  }),
  batch: async (s) => {
    raw.exec("BEGIN");
    try { for (const x of s) await x.run(); raw.exec("COMMIT"); } catch (e) { raw.exec("ROLLBACK"); throw e; }
  },
};

const A = { uid: "a" }, B = { uid: "b" }, admin = { uid: "z", email: ADMIN, emailVerified: true };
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

// الحماية من الطلبات الوهمية
{
  const { validPhone } = await import("../lib/phone.mjs");
  for (const bad of ["0555555555", "0612345678", "0798765432", "0412345679", "066123456"]) assert.equal(validPhone(bad), false, bad);
  for (const good of ["0661728394", "0550000001", "0770123987"]) assert.equal(validPhone(good), true, good);

  const T = Date.now() + 3600000, H = 3600000;
  await ok(commit(db, B, [set("stores/b/products/p1", product), set("stores/b/config/rates", { home: { 16: 400 }, desk: {} })], T));
  const events = [];
  const send = (id, ph, at, who = {}, name = "n") => commit(db, null, [set(`orderLocks/b_${ph}`, { at: ts }), set(`stores/b/orders/${id}`, { ...order, phone: ph, name })], at, { ...who, events });
  const doc = (id) => get(db, B, "stores/b/orders/" + id);
  const code = (c) => (e) => e.code === c;

  // طلبيتان لنفس الرقم في 24 ساعة
  await send("s1", "0550000001", T);
  await send("s2", "0550000001", T + 1000);
  assert.equal((await doc("s1")).suspicious, undefined);
  await assert.rejects(send("s3", "0550000001", T + H), code("daily-limit"));
  await send("s4", "0550000001", T + 25 * H);

  // نفس الجهاز بأرقام مختلفة: مشبوهة، والثالثة مرفوضة
  const dev = { device: "device0000000001", ip: "ip1" };
  await send("d1", "0661728391", T, dev);
  await send("d2", "0661728392", T + 1000, dev);
  assert.equal((await doc("d1")).suspicious, true);
  assert.equal((await doc("d2")).device, dev.device);
  assert.ok(events.some((e) => e.type === "suspicious"));
  await assert.rejects(send("d3", "0661728393", T + 2000, dev), code("daily-limit"));
  assert.equal(events.filter((e) => e.type === "burst").length, 0);
  // الرابعة خلال 5 دقائق: حظر وتنبيه واحد
  await assert.rejects(send("d4", "0661728394", T + 3000, dev), code("too-many"));
  await assert.rejects(send("d5", "0661728395", T + 4000, dev), code("too-many"));
  assert.equal(events.filter((e) => e.type === "burst").length, 1);
  assert.equal((await doc("d1")).attempts, 5);

  // نفس الرقم بأسماء مختلفة
  await send("n1", "0770123987", T, {}, "ali");
  await send("n2", "0770123987", T + 1000, {}, "omar");
  assert.match((await doc("n1")).reason, /بأسماء/);

  // قائمة الحظر: الرقم أو الجهاز
  await ok(commit(db, B, [set("stores/b/blocked/0550112233", { phone: "0550112233", devices: ["device0000000009"] })]));
  await assert.rejects(send("k1", "0550112233", T), code("blocked"));
  await assert.rejects(send("k2", "0661728399", T, { device: "device0000000009" }), code("blocked"));
  await assert.rejects(list(db, null, "stores/b/blocked"));
  await ok(commit(db, B, [del("stores/b/blocked/0550112233")]));
  await send("k3", "0550112233", T);

  const { clientIp } = await import("../lib/db/client.mjs");
  const req = (h) => new Request("https://x.dz", { headers: h });
  assert.equal(clientIp(req({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" })), "1.1.1.1");
  assert.equal(clientIp(req({ "cf-connecting-ip": "2a06:98c0:3600::103", "x-client-ip": "2.2.2.2" })), "2.2.2.2");
  assert.equal(clientIp(req({ "cf-connecting-ip": "2a06:98c0:3600::103" })), "");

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
