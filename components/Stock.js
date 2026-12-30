"use client";
import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, setDoc } from "../lib/data";
import { db } from "../lib/firebase";
import { ordersSince } from "../lib/loadOrders";
import Skeleton from "./Skeleton";

// أسعار الشراء والكميات محفوظة في وثيقة خاصة: الزبون لا يراها
export default function Stock({ uid }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ items: {} });
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all([
      getDocs(collection(db, "stores", uid, "products")),
      getDoc(doc(db, "stores", uid, "private", "finance")),
      ordersSince(uid, 0),
    ]).then(([p, f, o]) => {
      setForm({ items: {}, ...f.data() });
      setData({ products: p.docs.map((d) => ({ id: d.id, ...d.data() })), orders: o.orders });
    }).catch((e) => setMessage("تعذر التحميل: " + e.code));
  }, [uid]);

  if (!data) return message ? <p className="text-center">{message}</p> : <Skeleton />;

  const out = (p) => data.orders.filter((o) => ["confirmed", "shipping", "delivered"].includes(o.status))
    .reduce((n, o) => n + (o.productId === p.id ? o.qty : 0) + (o.bumpName === p.name ? 1 : 0), 0);
  const number = (v) => (v === "" ? undefined : Math.max(0, Math.round(Number(v))));
  const setItem = (id, field, v) => { setForm({ ...form, items: { ...form.items, [id]: { ...form.items[id], [field]: number(v) } } }); setMessage(""); };
  const setField = (field, v) => { setForm({ ...form, [field]: number(v) }); setMessage(""); };
  async function save(e) {
    e.preventDefault();
    try {
      await setDoc(doc(db, "stores", uid, "private", "finance"), JSON.parse(JSON.stringify(form)));
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }
  const input = (label, value, onChange) => (
    <label className="block flex-1 text-sm">{label}
      <input className="input mt-1" type="number" min="0" inputMode="numeric" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="card flex gap-2">
        {input("خسارة كل روتور (دج)", form.returnFee, (v) => setField("returnFee", v))}
        {input("الإعلانات في الشهر (دج)", form.ads, (v) => setField("ads", v))}
      </div>
      {!data.products.length && <p className="text-center text-slate-500">أضف منتجاً أولاً.</p>}
      {data.products.map((p) => {
        const item = form.items[p.id] || {};
        const left = item.qty === undefined ? null : item.qty - out(p);
        return (
          <div key={p.id} className="card space-y-2">
            <div className="flex justify-between gap-2">
              <p className="font-bold">{p.name}</p>
              {left !== null && <span className={`rounded-full px-3 text-sm font-bold ${left <= 3 ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>الباقي: {left}</span>}
            </div>
            <div className="flex gap-2">
              {input("سعر الشراء (دج)", item.cost, (v) => setItem(p.id, "cost", v))}
              {input("الكمية المستلمة", item.qty, (v) => setItem(p.id, "qty", v))}
            </div>
          </div>
        );
      })}
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}
