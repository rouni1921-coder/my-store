"use client";
import { useEffect, useRef, useState } from "react";
import { db, addDoc, collection, doc, documentId, getDocs, limit, orderBy, query, startAfter, mergeDoc, serverTimestamp, setDoc, where } from "../lib/data";
import { cdn, uploadImage } from "../lib/image";
import { moveToTrash } from "../lib/trash";
import { diff } from "../lib/diff";
import { readCache, writeCache } from "../lib/cache";
import Skeleton from "./Skeleton";

const empty = { name: "", price: "", sale: "", description: "", image: "", type: "physical", bump: "", bumpPrice: "", video: "", colors: "", sizes: "", offers: "" };

// "أحمر، أزرق" ⇐⇒ ["أحمر","أزرق"]
const toList = (text) => [...new Set(String(text || "").split(/[,،\n]/).map((x) => x.trim().slice(0, 30)).filter(Boolean))];
// "2=3500، 3=5000" = قطعتان بـ 3500 وثلاث بـ 5000
const toOffers = (text) => toList(text).map((x) => x.match(/^(\d+)\s*[=:]\s*(\d+)(\s*\+?\s*(?:توصيل\s*)?مجاني)?$/)).map((m) => m && { qty: Number(m[1]), price: Number(m[2]), ...(m[3] && { free: true }) });
const toForm = (p) => ({ ...empty, ...p, colors: (p.colors || []).join("، "), sizes: (p.sizes || []).join("، "), offers: (p.offers || []).map((o) => `${o.qty}=${o.price}${o.free ? " مجاني" : ""}`).join("، ") });

export default function Products({ uid }) {
  const cacheKey = uid + ":products";
  const [list, setList] = useState(() => readCache(cacheKey));
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const original = useRef({});
  const [error, setError] = useState("");
  const col = () => collection(db, "stores", uid, "products");
  const [more, setMore] = useState(() => readCache(cacheKey)?.length === 20);
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // 20 منتجاً في كل مرة. البحث يطابق بداية الاسم
  async function load(term = search, after = null) {
    const parts = term
      ? [where("name", ">=", term), where("name", "<=", term + "\uf8ff"), orderBy("name")]
      : [orderBy(documentId())];
    if (after) parts.push(startAfter(term ? after.name : after.id));
    try {
      const snap = await getDocs(query(col(), ...parts, limit(20)));
      const found = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setList((l) => (after ? [...l, ...found] : found));
      if (!term && !after) writeCache(cacheKey, found);
      setMore(found.length === 20);
    } catch (e) {
      setError("تعذر التحميل: " + e.code);
    }
  }
  useEffect(() => { load(""); }, [uid]);

  function reset() { setForm(empty); setEditing(null); }

  async function save(e) {
    e.preventDefault();
    setError("");
    const data = {
      name: form.name.trim(), price: Number(form.price), sale: Number(form.sale || 0),
      description: form.description.trim(), image: form.image, type: form.type, video: (form.video || "").trim(),
      bump: form.bump || "", bumpPrice: form.bump ? Number(form.bumpPrice) : 0,
      colors: toList(form.colors), sizes: toList(form.sizes), offers: toOffers(form.offers),
    };
    if (data.offers.some((o) => !o || o.qty < 2 || o.qty > 10 || o.price < 1) || new Set(data.offers.map((o) => o.qty)).size !== data.offers.length)
      return setError("عروض الكمية تُكتب هكذا: 2=3500، 3=5000 (الكمية من 2 إلى 10)، وأضف كلمة مجاني للتوصيل المجاني");
    if (data.sale >= data.price) return setError("سعر التخفيض يجب أن يكون أقل من السعر");
    try {
      if (editing) {
        // نقارن بما كان في النموذج عند فتحه، فلا نمسح تعديلاً من جهاز آخر
        const patch = diff(original.current, data);
        if (Object.keys(patch).length) await mergeDoc(doc(db, "stores", uid, "products", editing), patch);
      }
      else await addDoc(col(), data);
      reset();
      load();
    } catch (err) {
      setError("تعذر الحفظ: " + err.code);
    }
  }

  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const image = await uploadImage(file);
      // نسجل الرفع: إذا لم تُحفظ الصورة في منتج تُمسح بعد يومين
      const key = image.split("/").pop().split(".")[0];
      setDoc(doc(db, "stores", uid, "uploads", key), { url: image, at: serverTimestamp() }).catch(() => {});
      setForm((f) => ({ ...f, image }));
    } catch (err) {
      setError("تعذر رفع الصورة: " + err.message);
    }
    setUploading(false);
  }

  async function remove(id) {
    if (!confirm("نقل المنتج إلى سلة المحذوفات؟")) return;
    try {
      await moveToTrash(uid, "products", id);
      load();
    } catch (e) {
      setError("تعذر الحذف: " + e.code);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card space-y-3">
        <h2 className="font-bold">{editing ? "تعديل المنتج" : "إضافة منتج"}</h2>
        <input className="input" name="name" required maxLength={100} placeholder="اسم المنتج" value={form.name} onChange={change} />
        <div className="flex gap-2">
          <input className="input" name="price" type="number" min="1" step="1" required placeholder="السعر دج" value={form.price} onChange={change} />
          <input className="input" name="sale" type="number" min="0" step="1" placeholder="بعد التخفيض" value={form.sale || ""} onChange={change} />
        </div>
        <input className="input" name="colors" maxLength={600} placeholder="الألوان (اختياري): أحمر، أزرق" value={form.colors} onChange={change} />
        <input className="input" name="sizes" maxLength={600} placeholder="المقاسات (اختياري): S، M، L" value={form.sizes} onChange={change} />
        <input className="input" name="offers" maxLength={200} placeholder="عروض الكمية (اختياري): 2=4200 مجاني، 3=5000" value={form.offers} onChange={change} />
        <textarea className="input" name="description" maxLength={2000} rows={3} placeholder="الوصف" value={form.description} onChange={change} />
        <label className="btn2 block cursor-pointer">
          {uploading ? "جارٍ رفع الصورة..." : form.image ? "تغيير الصورة" : "رفع صورة من الهاتف"}
          <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={pick} />
        </label>
        {form.image && (
          <div className="flex items-center gap-3">
            <img src={cdn(form.image, 200)} alt="" className="h-20 w-20 rounded-lg object-cover" />
            <button type="button" className="btn2 text-red-600" onClick={() => setForm({ ...form, image: "" })}>حذف الصورة</button>
          </div>
        )}
        <input className="input" name="video" type="url" dir="ltr" maxLength={500} pattern="https://.*" placeholder="رابط فيديو (YouTube, TikTok, Facebook, Instagram)" value={form.video || ""} onChange={change} />
        <select className="input" name="type" value={form.type} onChange={change}>
          <option value="physical">منتج ملموس</option>
          <option value="digital">منتج رقمي</option>
        </select>
        <select className="input" name="bump" value={form.bump} onChange={change}>
          <option value="">بدون عرض إضافي (Order Bump)</option>
          {form.bump && !list?.some((p) => p.id === form.bump) && <option value={form.bump}>المنتج المقترح الحالي</option>}
          {list?.filter((p) => p.id !== editing && p.type === form.type).map((p) => <option key={p.id} value={p.id}>اقترح معه: {p.name}</option>)}
        </select>
        {form.bump && <input className="input" name="bumpPrice" type="number" min="1" step="1" required placeholder="سعره داخل العرض دج" value={form.bumpPrice || ""} onChange={change} />}
        {error && <p className="text-red-600">{error}</p>}
        <button className="btn" disabled={uploading}>{editing ? "حفظ التعديل" : "إضافة"}</button>
        {editing && <button type="button" className="btn2 w-full" onClick={reset}>إلغاء</button>}
      </form>

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const term = e.target.q.value.trim(); setSearch(term); load(term); }}>
        <input className="input" name="q" placeholder="ابحث بأول حروف اسم المنتج" />
        <button className="btn2 shrink-0">بحث</button>
      </form>
      {list === null && <Skeleton />}
      {list?.length === 0 && <p className="text-center text-slate-500">{search ? "لا توجد نتيجة." : "لا توجد منتجات بعد."}</p>}
      {list?.map((p) => (
        <div key={p.id} className="card flex items-center gap-3">
          {p.image && <img src={cdn(p.image, 200)} loading="lazy" alt="" className="h-16 w-16 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1">
            <p data-raw className="truncate font-bold">{p.name}</p>
            <p className="text-violet-700">{p.sale || p.price} دج</p>
          </div>
          <button className="btn2" onClick={() => { const { id, ...fields } = p; original.current = fields; setForm(toForm(p)); setEditing(p.id); scrollTo(0, 0); }}>تعديل</button>
          <button className="btn2 text-red-600" onClick={() => remove(p.id)}>حذف</button>
        </div>
      ))}
      {more && <button className="btn2 w-full" onClick={() => load(search, list[list.length - 1])}>عرض المزيد</button>}
    </div>
  );
}
