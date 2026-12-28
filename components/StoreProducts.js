"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { collection, documentId, getDocs, limit, orderBy, query, startAfter, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { cdn } from "../lib/image";
import { startPixel, startTikTok } from "../lib/pixel";

export default function StoreProducts({ store, first }) {
  const [list, setList] = useState(first);
  const [more, setMore] = useState(first.length === 20);
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const color = store.design.color || "#5b21b6";

  useEffect(() => {
    startPixel(store.pixels.facebook);
    startTikTok(store.pixels.tiktok);
  }, []);

  // القراءة من القاعدة تحدث فقط عند البحث أو طلب المزيد
  async function load(search, after) {
    const parts = search
      ? [where("name", ">=", search), where("name", "<=", search + "\uf8ff"), orderBy("name")]
      : [orderBy(documentId())];
    if (after) parts.push(startAfter(search ? after.name : after.id));
    setBusy(true);
    setError("");
    try {
      const snap = await getDocs(query(collection(db, "stores", store.uid, "products"), ...parts, limit(20)));
      const found = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setList((l) => (after ? [...l, ...found] : found));
      setMore(found.length === 20);
      setTerm(search);
    } catch {
      setError("تعذر التحميل، حاول من جديد");
    }
    setBusy(false);
  }

  return (
    <>
      <form className="mb-3 flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        const q = e.target.q.value.trim();
        if (q) return load(q);
        setList(first); setMore(first.length === 20); setTerm("");
      }}>
        <input className="input" name="q" placeholder="ابحث عن منتج" />
        <button className="btn2 shrink-0" disabled={busy}>بحث</button>
      </form>
      {error && <p className="text-center text-red-600">{error}</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {list.length === 0 && <p className="col-span-full text-center">{term ? "لا توجد نتيجة." : "لا توجد منتجات بعد."}</p>}
        {list.map((p) => (
          <Link key={p.id} href={`/s/${store.slug}/p/${p.id}`} prefetch={false} className="card p-2 text-right">
            {p.image && <img src={cdn(p.image, 500)} alt={p.name} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />}
            <p className="mt-2 font-bold">{p.name}</p>
            <p className="font-black text-violet-700">
              {p.sale || p.price} دج
              {p.sale > 0 && <s className="mr-2 text-sm font-normal text-slate-400">{p.price}</s>}
            </p>
            <span className="btn mt-2 p-2" style={{ background: color }}>اطلب الآن</span>
          </Link>
        ))}
      </div>
      {more && <button className="btn2 mt-3 w-full" disabled={busy} onClick={() => load(term, list[list.length - 1])}>عرض المزيد</button>}
    </>
  );
}
