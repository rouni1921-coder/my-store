"use client";
import { useEffect, useState } from "react";
import { collection, getDocs } from "../lib/data";
import { db } from "../lib/firebase";
import { useDoc } from "../lib/useDoc";
import { moveToTrash } from "../lib/trash";

export default function LandingPages({ uid, store }) {
  const [products, setProducts] = useState(null);
  const [id, setId] = useState("");

  useEffect(() => {
    getDocs(collection(db, "stores", uid, "products"))
      .then((s) => setProducts(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch(() => setProducts([]));
  }, [uid]);

  if (!products) return <p className="text-center">جارٍ التحميل...</p>;
  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <p className="text-sm text-slate-500">صفحة خاصة بمنتج واحد تضع رابطها في إعلاناتك.</p>
        <select className="input" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">اختر المنتج</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {id && <PageForm key={id} onDeleted={() => setId("")} uid={uid} id={id} link={`/s/${store.slug}/p/${id}`} />}
    </div>
  );
}

function PageForm({ uid, id, link, onDeleted }) {
  const { data, change, save, message } = useDoc(`stores/${uid}/pages/${id}`, { headline: "", points: "" });
  const [copied, setCopied] = useState(false);
  async function remove() {
    if (!confirm("نقل صفحة الهبوط إلى سلة المحذوفات؟")) return;
    try {
      await moveToTrash(uid, "pages", id);
      onDeleted();
    } catch (e) {
      alert("تعذر الحذف: " + e.code);
    }
  }
  if (!data) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="card space-y-3">
      <input className="input" name="headline" maxLength={120} placeholder="عنوان جذاب" value={data.headline} onChange={change} />
      <textarea className="input" name="points" rows={5} maxLength={1000} placeholder="ميزة في كل سطر" value={data.points} onChange={change} />
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
      <div className="flex gap-2">
        <a className="btn2 flex-1" href={link} target="_blank">معاينة</a>
        <button type="button" className="btn2 flex-1" onClick={async () => { await navigator.clipboard.writeText(location.origin + link); setCopied(true); }}>{copied ? "تم ✅" : "نسخ الرابط"}</button>
      </div>
      <button type="button" className="btn2 w-full text-red-600" onClick={remove}>حذف الصفحة</button>
    </form>
  );
}
