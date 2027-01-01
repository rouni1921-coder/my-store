"use client";
import { useEffect, useState } from "react";
import { db, collection, documentId, getDocs, limit, orderBy, query, startAfter, where } from "../lib/data";
import { Button, Picture, Price, cardStyle } from "./StoreLook";
import { themeOf } from "../lib/theme";
import { keepClickIds, startPixel, startSnap, startTikTok } from "../lib/pixel";

export default function StoreProducts({ store, first }) {
  const [list, setList] = useState(first);
  const [more, setMore] = useState(first.length === 20);
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const theme = themeOf(store.design);

  useEffect(() => {
    startPixel(store.pixels.facebook);
    startTikTok(store.pixels.tiktok);
    startSnap(store.pixels.snap);
    keepClickIds();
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
      <div className={`grid gap-3 md:grid-cols-3 ${theme.columns === "1" ? "grid-cols-1" : "grid-cols-2"}`}>
        {list.length === 0 && <p className="col-span-full text-center">{term ? "لا توجد نتيجة." : "لا توجد منتجات بعد."}</p>}
        {list.map((p) => (
          <a key={p.id} href={`/s/${store.slug}/p/${p.id}`} className="card sf-card p-2 text-center" style={cardStyle(theme)}>
            <Picture t={theme} product={p} width={500} />
            <p data-raw className="mt-2 font-bold">{p.name}</p>
            <Price t={theme} product={p} />
            <Button t={theme}>اطلب الآن</Button>
          </a>
        ))}
      </div>
      {more && <button className="btn2 mt-3 w-full" disabled={busy} onClick={() => load(term, list[list.length - 1])}>عرض المزيد</button>}
    </>
  );
}
