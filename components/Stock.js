"use client";
import { useEffect, useState } from "react";
import { db, collection, getDocs, soldItems } from "../lib/data";
import { useSynced } from "../lib/useSynced";
import { useReturn } from "../lib/useReturn";
import Skeleton from "./Skeleton";

// أسعار الشراء والكميات محفوظة في وثيقة خاصة: الزبون لا يراها
export default function Stock({ uid }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const { data: form, setData: setForm, save, message, setMessage } = useSynced(`stores/${uid}/private/finance`, { items: {} });

  function load() {
    Promise.all([getDocs(collection(db, "stores", uid, "products")), soldItems(uid)])
      .then(([p, sold]) => setData({ products: p.docs.map((d) => ({ id: d.id, ...d.data() })), sold }))
      .catch((e) => setError("تعذر التحميل: " + e.code));
  }
  useEffect(() => { load(); }, [uid]);
  useReturn(load);

  if (!data || !form) return error || message ? <p className="text-center">{error || message}</p> : <Skeleton />;

  const out = (p) => data.sold.reduce((n, r) => n + (r.id === p.id ? r.qty : 0) + (r.bump === p.name ? r.n : 0), 0);
  const number = (v) => (v === "" ? undefined : Math.max(0, Math.round(Number(v))));
  const setItem = (id, field, v) => { setForm({ ...form, items: { ...form.items, [id]: { ...form.items[id], [field]: number(v) } } }); setMessage(""); };
  const setField = (field, v) => { setForm({ ...form, [field]: number(v) }); setMessage(""); };
  const input = (label, value, onChange) => (
    <label className="block flex-1 text-sm">{label}
      <input className="input mt-1" type="number" min="0" inputMode="numeric" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="card grid grid-cols-2 gap-2">
        {input("خسارة كل روتور (دج)", form.returnFee, (v) => setField("returnFee", v))}
        {input("تغليف كل طرد (دج)", form.packaging, (v) => setField("packaging", v))}
        {input("الإعلانات في اليوم (دج)", form.adsDaily, (v) => setField("adsDaily", v))}
        {input("أو الإعلانات في الشهر (دج)", form.ads, (v) => setField("ads", v))}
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
