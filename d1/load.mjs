// اختبار حماية وضغط على wrangler dev المحلي (قاعدة D1 محلية، ليس الإنتاج)
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const URL_ = "http://127.0.0.1:8787/api/db";
const doc = (path, data) => `INSERT OR REPLACE INTO docs VALUES ('${path}', '${path.split("/").slice(0, -1).join("/")}', '${JSON.stringify(data)}');`;
execFileSync("npx", ["wrangler", "d1", "execute", "my-store-db", "--local", "--command", [
  doc("slugs/load", { uid: "load" }),
  doc("stores/load", { name: "load", phone: "0550000000", wilaya: 16, slug: "load", active: true, createdAt: Date.now() }),
  doc("stores/load/products/p1", { name: "p", price: 1000, sale: 0, description: "", image: "", type: "physical" }),
  doc("stores/load/config/rates", { home: { 16: 400 }, desk: {} }),
].join("")], { stdio: "ignore" });

let id = 0;
async function send(phone, ip, dev) {
  const writes = [{ type: "set", path: `stores/load/orders/o${Date.now()}x${id++}`, data: {
    productId: "p1", productName: "p", qty: 1, unitPrice: 1000, fee: 400, total: 1400, coupon: "", discount: 0,
    type: "home", wilaya: 16, commune: "c", name: "n", phone, status: "new", createdAt: { __ts: true },
  } }];
  const start = performance.now();
  const res = await fetch(URL_, { method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify({ op: "commit", writes, dev }) });
  return { code: res.ok ? "ok" : (await res.json().catch(() => ({}))).error || res.status, ms: performance.now() - start };
}
const tally = (r) => r.reduce((t, x) => ({ ...t, [x.code]: (t[x.code] || 0) + 1 }), {});
const phone = (n) => "0661" + String(100000 + n * 7);
const device = (n) => "loaddevice" + String(n).padStart(8, "0");

// 1) 500 زبون مختلف، 25 في نفس اللحظة
const all = [], begin = performance.now();
for (let i = 0; i < 500; i += 25)
  all.push(...await Promise.all(Array.from({ length: 25 }, (_, k) => send(phone(i + k), `10.0.${(i + k) >> 8}.${(i + k) & 255}`, device(i + k)))));
const ms = all.map((x) => x.ms).sort((a, b) => a - b), seconds = (performance.now() - begin) / 1000;
console.log("500 orders", tally(all), `${(500 / seconds).toFixed(0)} req/s, p50 ${ms[250].toFixed(0)}ms, p95 ${ms[475].toFixed(0)}ms, max ${ms[499].toFixed(0)}ms`);
assert.equal(tally(all).ok, 500);

// 2) 30 طلباً متزامناً من نفس الجهاز و IP
const same = await Promise.all(Array.from({ length: 30 }, (_, k) => send(phone(1000 + k), "10.9.9.9", device(9999))));
console.log("same device x30", tally(same));
assert.equal(tally(same).ok, 1);

// 3) 30 طلباً متزامناً بنفس الرقم من أجهزة مختلفة
const one = await Promise.all(Array.from({ length: 30 }, (_, k) => send(phone(2000), `10.8.0.${k}`, device(3000 + k))));
console.log("same phone x30", tally(one));
assert.equal(tally(one).ok, 4);
