"use client";
import { useEffect, useState } from "react";
import { db, collection, getDocs, doc, setDoc, serverTimestamp } from "../lib/data";
import { useSynced } from "../lib/useSynced";
import ThemeEditor from "./ThemeEditor";
import { moveToTrash } from "../lib/trash";
import { uploadImage, cdn } from "../lib/image";
import { parseGallery } from "../lib/gallery.mjs";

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
      {id && <PageForm key={id} product={products.find((p) => p.id === id)} onDeleted={() => setId("")} uid={uid} id={id} link={`/s/${store.slug}/p/${id}`} />}
    </div>
  );
}

function PageForm({ uid, id, link, onDeleted, product }) {
  const { data, setData, save, message, setMessage } = useSynced(`stores/${uid}/pages/${id}`, { headline: "", points: "", note: "", gallery: "" });
  const design = useSynced(`stores/${uid}/config/design`, {}).data;
  const set = (patch) => { setData((d) => ({ ...d, ...patch })); setMessage(""); };
  const change = (e) => set({ [e.target.name]: e.target.value });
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
  if (!data || !design) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="card space-y-3">
      <input className="input" name="headline" maxLength={120} placeholder="عنوان جذاب" value={data.headline} onChange={change} />
      <textarea className="input" name="points" rows={5} maxLength={1000} placeholder="ميزة في كل سطر" value={data.points} onChange={change} />
      <Gallery uid={uid} value={data.gallery || ""} change={(next) => { setData((d) => ({ ...d, gallery: next(d.gallery || "") })); setMessage(""); }} />
      <textarea className="input" name="note" rows={3} maxLength={500} placeholder="نص إضافي (ضمان، طريقة الاستعمال...)" value={data.note} onChange={change} />
      <ThemeEditor uid={uid} value={data} store={design} set={set} product={product} />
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

function Gallery({ uid, value, change }) {
  const [state, setState] = useState("");
  const images = parseGallery(value);

  // ترفع واحدة بعد واحدة، وكل صورة تظهر فور وصولها
  async function pick(e) {
    const files = [...e.target.files];
    e.target.value = "";
    let failed = 0;
    for (const [i, file] of files.entries()) {
      setState(`جارٍ الرفع: ${i + 1}/${files.length}`);
      try {
        const line = await uploadImage(file, "gallery");
        const url = line.split("#")[0];
        // نسجل الرفع: إذا لم تُحفظ الصورة تُمسح بعد يومين
        setDoc(doc(db, "stores", uid, "uploads", url.split("/").pop().split(".")[0]), { url, at: serverTimestamp() }).catch(() => {});
        change((old) => (old ? old + "\n" + line : line));
      } catch {
        failed++;
      }
    }
    setState(failed ? `تعذر رفع: ${failed}` : "");
  }
  const edit = (i, to) => change((old) => {
    const list = old.split("\n").filter(Boolean);
    const [line] = list.splice(i, 1);
    if (to !== null) list.splice(to, 0, line);
    return list.join("\n");
  });
  const busy = state.startsWith("جارٍ");

  return (
    <div className="space-y-2">
      <p className="font-bold">صور الإشهار</p>
      <label className="btn2 block cursor-pointer">
        ＋ أضف صوراً
        <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={pick} />
      </label>
      {state && <p className="text-center text-sm text-amber-700">{state}</p>}
      {images.map((g, i) => (
        <div key={g.line} className="flex items-center gap-2">
          <span className="w-6 text-center text-sm font-bold" data-raw>{i + 1}</span>
          <img src={cdn(g.url, 200)} alt="" loading="lazy" className="h-16 w-16 rounded-lg object-cover" />
          <span className="flex-1" />
          <button type="button" className="btn2" aria-label="للأعلى" disabled={busy || i === 0} onClick={() => edit(i, i - 1)}>↑</button>
          <button type="button" className="btn2" aria-label="للأسفل" disabled={busy || i === images.length - 1} onClick={() => edit(i, i + 1)}>↓</button>
          <button type="button" className="btn2 text-red-600" aria-label="حذف" disabled={busy} onClick={() => edit(i, null)}>✕</button>
        </div>
      ))}
      {images.length > 0 && <p className="text-xs text-slate-500">اضغط "حفظ" حتى تظهر للزبون.</p>}
    </div>
  );
}
