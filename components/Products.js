"use client";
import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

const empty = { name: "", price: "", sale: "", description: "", image: "", type: "physical" };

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
      description: form.description.trim(), image: form.image.trim(), type: form.type,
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
        <input className="input" name="image" type="url" dir="ltr" pattern="https://.*" placeholder="https:// رابط الصورة" value={form.image} onChange={change} />
        <select className="input" name="type" value={form.type} onChange={change}>
          <option value="physical">منتج ملموس</option>
          <option value="digital">منتج رقمي</option>
        </select>
        {error && <p className="text-red-600">{error}</p>}
        <button className="btn">{editing ? "حفظ التعديل" : "إضافة"}</button>
        {editing && <button type="button" className="btn2 w-full" onClick={reset}>إلغاء</button>}
      </form>

      {list === null && <p className="text-center">جاري التحميل...</p>}
      {list?.length === 0 && <p className="text-center text-slate-500">لا توجد منتجات بعد.</p>}
      {list?.map((p) => (
        <div key={p.id} className="card flex items-center gap-3">
          {p.image && <img src={p.image} alt="" className="h-16 w-16 rounded-lg object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.name}</p>
            <p className="text-emerald-700">{p.sale || p.price} دج</p>
          </div>
          <button className="btn2" onClick={() => { setForm({ ...empty, ...p }); setEditing(p.id); scrollTo(0, 0); }}>تعديل</button>
          <button className="btn2 text-red-600" onClick={() => remove(p.id)}>حذف</button>
        </div>
      ))}
    </div>
  );
}
