"use client";
import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { shrinkImage } from "../lib/image";

const empty = { name: "", price: "", sale: "", description: "", image: "", type: "physical", bump: "", bumpPrice: "" };

export default function Products({ uid }) {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const col = () => collection(db, "stores", uid, "products");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function load() {
    try {
      const snap = await getDocs(col());
      setList(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e) {
      setError("تعذر التحميل: " + e.code);
    }
  }
  useEffect(() => { load(); }, [uid]);

  function reset() { setForm(empty); setEditing(null); }

  async function save(e) {
    e.preventDefault();
    setError("");
    const data = {
      name: form.name.trim(), price: Number(form.price), sale: Number(form.sale || 0),
      description: form.description.trim(), image: form.image, type: form.type,
      bump: form.bump || "", bumpPrice: form.bump ? Number(form.bumpPrice) : 0,
    };
    if (data.sale >= data.price) return setError("سعر التخفيض يجب أن يكون أقل من السعر");
    try {
      if (editing) await updateDoc(doc(db, "stores", uid, "products", editing), data);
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
    try {
      const image = await shrinkImage(file);
      setForm((f) => ({ ...f, image }));
      setError("");
    } catch (err) {
      setError("تعذرت قراءة الصورة، جرب صورة أخرى");
    }
  }

  async function remove(id) {
    if (!confirm("حذف المنتج؟")) return;
    await deleteDoc(doc(db, "stores", uid, "products", id));
    load();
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
        <textarea className="input" name="description" maxLength={2000} rows={3} placeholder="الوصف" value={form.description} onChange={change} />
        <label className="btn2 block cursor-pointer">
          {form.image ? "تغيير الصورة" : "رفع صورة من الهاتف"}
          <input type="file" accept="image/*" className="hidden" onChange={pick} />
        </label>
        {form.image && (
          <div className="flex items-center gap-3">
            <img src={form.image} alt="" className="h-20 w-20 rounded-lg object-cover" />
            <button type="button" className="btn2 text-red-600" onClick={() => setForm({ ...form, image: "" })}>حذف الصورة</button>
          </div>
        )}
        <select className="input" name="type" value={form.type} onChange={change}>
          <option value="physical">منتج ملموس</option>
          <option value="digital">منتج رقمي</option>
        </select>
        <select className="input" name="bump" value={form.bump} onChange={change}>
          <option value="">بدون عرض إضافي (Order Bump)</option>
          {list?.filter((p) => p.id !== editing && p.type === form.type).map((p) => <option key={p.id} value={p.id}>اقترح معه: {p.name}</option>)}
        </select>
        {form.bump && <input className="input" name="bumpPrice" type="number" min="1" step="1" required placeholder="سعره داخل العرض دج" value={form.bumpPrice || ""} onChange={change} />}
        {error && <p className="text-red-600">{error}</p>}
        <button className="btn">{editing ? "حفظ التعديل" : "إضافة"}</button>
        {editing && <button type="button" className="btn2 w-full" onClick={reset}>إلغاء</button>}
      </form>

      {list === null && <p className="text-center">جارٍ التحميل...</p>}
      {list?.length === 0 && <p className="text-center text-slate-500">لا توجد منتجات بعد.</p>}
      {list?.map((p) => (
        <div key={p.id} className="card flex items-center gap-3">
          {p.image && <img src={p.image} alt="" className="h-16 w-16 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.name}</p>
            <p className="text-violet-700">{p.sale || p.price} دج</p>
          </div>
          <button className="btn2" onClick={() => { setForm({ ...empty, ...p }); setEditing(p.id); scrollTo(0, 0); }}>تعديل</button>
          <button className="btn2 text-red-600" onClick={() => remove(p.id)}>حذف</button>
        </div>
      ))}
    </div>
  );
}
