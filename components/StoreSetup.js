"use client";
import { useState } from "react";
import { doc, getDoc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { wilayas } from "../lib/wilayas";

export default function StoreSetup({ user, store, onDone }) {
  const [form, setForm] = useState({
    name: store?.name || "", slug: "", phone: store?.phone || "", wilaya: store?.wilaya || "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const slug = form.slug.trim().toLowerCase();
    const data = { name: form.name.trim(), phone: form.phone.trim(), wilaya: Number(form.wilaya), slug };
    try {
      if ((await getDoc(doc(db, "slugs", slug))).exists()) {
        setError("هذا الرابط محجوز، اختر غيره");
        return setBusy(false);
      }
      const batch = writeBatch(db);
      batch.set(doc(db, "slugs", slug), { uid: user.uid });
      const ref = doc(db, "stores", user.uid);
      if (store) batch.update(ref, data);
      else batch.set(ref, { ...data, active: true, createdAt: serverTimestamp() });
      await batch.commit();
      onDone({ ...store, active: store?.active ?? true, ...data });
    } catch (err) {
      setError(err.code === "permission-denied"
        ? "تعذر إنشاء المتجر: الرابط محجوز أو المعلومات غير مقبولة (permission-denied)"
        : "تعذر إنشاء المتجر، تأكد من الإنترنت (" + err.code + ")");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-3 p-6">
      <h1 className="text-2xl font-bold">أنشئ متجرك</h1>
      <input className="input" name="name" required maxLength={60} placeholder="اسم المتجر" value={form.name} onChange={change} />
      <input className="input" name="slug" dir="ltr" required pattern="[a-zA-Z0-9\-]{3,30}"
        placeholder="my-shop" value={form.slug} onChange={change} />
      <p className="text-sm text-slate-500">رابط المتجر: حروف لاتينية وأرقام وشرطة، ولا يمكن تغييره لاحقاً.</p>
      <input className="input" name="phone" type="tel" required pattern="0[5-7][0-9]{8}" placeholder="رقم الهاتف" value={form.phone} onChange={change} />
      <select className="input" name="wilaya" required value={form.wilaya} onChange={change}>
        <option value="">اختر الولاية</option>
        {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
      </select>
      {error && <p className="text-red-600">{error}</p>}
      <button className="btn" disabled={busy}>حفظ</button>
    </form>
  );
}
