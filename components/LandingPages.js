"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { db, collection, getDocs, doc, setDoc, mergeDoc, serverTimestamp } from "../lib/data";
import { useSynced } from "../lib/useSynced";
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
      {id && <PageForm key={id} onDeleted={() => setId("")} product={products.find((p) => p.id === id)} uid={uid} id={id} link={`/s/${store.slug}/p/${id}`} />}
    </div>
  );
}

function PageForm({ uid, id, link, onDeleted, product }) {
  const path = `stores/${uid}/pages/${id}`;
  const { data, setData, save, saved, dirty, message, setMessage } = useSynced(path, { headline: "", points: "", note: "", gallery: "", hideColor: "", hideSize: "", hideCoupon: "" });
  const [preview, setPreview] = useState(false);
  const list = useRef("");
  list.current = data?.gallery || "";
  const queue = useRef(Promise.resolve());

  // الصور تُحفظ وحدها بعد كل رفع أو حذف أو ترتيب
  function setGallery(next) {
    const value = next(list.current);
    list.current = value;
    setData((d) => ({ ...d, gallery: value }));
    setMessage("جارٍ حفظ الصور...");
    queue.current = queue.current.then(() => mergeDoc(doc(db, path), { gallery: value })).then(
      () => { if (list.current === value) { saved({ gallery: value }); setMessage("تم حفظ الصور ✅"); } },
      (e) => setMessage("تعذر الحفظ: " + e.code));
  }
  async function showPreview() {
    await queue.current;
    if (!dirty || (await save())) setPreview(true);
  }
  const change = (e) => { setData((d) => ({ ...d, [e.target.name]: e.target.value })); setMessage(""); };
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
      <Gallery uid={uid} value={data.gallery || ""} change={setGallery} />
      <textarea className="input" name="note" rows={3} maxLength={500} placeholder="نص إضافي (ضمان، طريقة الاستعمال...)" value={data.note} onChange={change} />
      <p className="text-xs text-slate-500">شكل الصفحة يتبع "تصميم المتجر".</p>
      <div className="space-y-1">
        <p className="font-bold">خانات استمارة الطلب</p>
        {[["hideColor", "إظهار اللون", product?.colors?.length], ["hideSize", "إظهار المقاس", product?.sizes?.length], ["hideCoupon", "إظهار القسيمة", true]].map(([key, label, on]) => on ? (
          <label key={key} className="flex items-center gap-3">
            <input type="checkbox" className="h-5 w-5" checked={data[key] !== "1"} onChange={(e) => { setData((d) => ({ ...d, [key]: e.target.checked ? "" : "1" })); setMessage(""); }} />
            <span>{label}</span>
          </label>
        ) : null)}
      </div>
      {message && <p className="text-center">{message}</p>}
      <button className="btn" disabled={!dirty}>{dirty ? "حفظ التغييرات" : "محفوظ ✅"}</button>
      <div className="flex gap-2">
        <button type="button" className="btn2 flex-1" onClick={showPreview}>معاينة</button>
        <button type="button" className="btn2 flex-1" onClick={async () => { await navigator.clipboard.writeText(location.origin + link); setCopied(true); }}>{copied ? "تم ✅" : "نسخ الرابط"}</button>
      </div>
      <button type="button" className="btn2 w-full text-red-600" onClick={remove}>حذف الصفحة</button>
      {preview && createPortal(
        <div className="fixed inset-0 flex flex-col bg-white" style={{ zIndex: 1000 }}>
          <button type="button" className="btn2 m-2" onClick={() => setPreview(false)}>✕ إغلاق المعاينة</button>
          <iframe title="preview" src={link + "?preview=1"} className="w-full flex-1 border-0" />
        </div>, document.body)}
    </form>
  );
}

function Gallery({ uid, value, change }) {
  const [state, setState] = useState("");
  const images = parseGallery(value);
  const [drag, setDrag] = useState(null);

  function move(e) {
    if (!drag) return;
    const row = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-i]");
    if (row) setDrag({ ...drag, to: Number(row.dataset.i) });
    if (e.clientY < 90) window.scrollBy(0, -20);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 20);
  }
  function drop() {
    if (drag && drag.from !== drag.to) edit(drag.from, drag.to);
    setDrag(null);
  }

  // ترفع واحدة بعد واحدة، وكل صورة تظهر فور وصولها
  async function pick(e) {
    const files = [...e.target.files];
    e.target.value = "";
    let failed = 0;
    let reason = "";
    for (const [i, file] of files.entries()) {
      setState(`جارٍ الرفع: ${i + 1}/${files.length}`);
      try {
        const line = await uploadImage(file, "gallery");
        const url = line.split("#")[0];
        // نسجل الرفع: إذا لم تُحفظ الصورة تُمسح بعد يومين
        setDoc(doc(db, "stores", uid, "uploads", url.split("/").pop().split(".")[0]), { url, at: serverTimestamp() }).catch(() => {});
        change((old) => (old ? old + "\n" + line : line));
      } catch (err) {
        reason = err.message;
        failed++;
      }
    }
    setState(failed ? `تعذر رفع: ${failed} (${reason})` : "");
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
        <div key={g.line} data-i={i} className={`flex items-center gap-2 rounded-xl ${drag?.to === i ? "ring-2 ring-violet-500" : ""} ${drag?.from === i ? "opacity-50" : ""}`}>
          <button type="button" className="btn2 cursor-grab" style={{ touchAction: "none" }} aria-label="اسحب للترتيب" disabled={busy}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, to: i }); }}
            onPointerMove={move} onPointerUp={drop} onPointerCancel={() => setDrag(null)}>☰</button>
          <span className="w-6 text-center text-sm font-bold" data-raw>{i + 1}</span>
          <img src={cdn(g.url, 200)} alt="" loading="lazy" className="h-16 w-16 rounded-lg object-cover" />
          <span className="flex-1" />
          <button type="button" className="btn2" aria-label="للأعلى" disabled={busy || i === 0} onClick={() => edit(i, i - 1)}>↑</button>
          <button type="button" className="btn2" aria-label="للأسفل" disabled={busy || i === images.length - 1} onClick={() => edit(i, i + 1)}>↓</button>
          <button type="button" className="btn2 text-red-600" aria-label="حذف" disabled={busy} onClick={() => edit(i, null)}>✕</button>
        </div>
      ))}
      {images.length > 1 && <p className="text-xs text-slate-500">اسحب من ☰ لترتيب الصور. تُحفظ وحدها.</p>}
    </div>
  );
}
