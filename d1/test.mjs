// اختبار صلاحيات D1 على SQLite محلي: node d1/test.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { commit, count, get, list, ADMIN, TRASH_MS } from "../lib/db/core.mjs";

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
await no(commit(db, null, buy("o2")));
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
console.log("كل اختبارات الصلاحيات نجحت ✅");
