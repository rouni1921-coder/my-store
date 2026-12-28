"use client";
import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { wilayas } from "../lib/wilayas";
import { useDoc } from "../lib/useDoc";
import Delivery from "./Delivery";

function Card({ title, children }) {
  return (
    <details className="card">
      <summary className="cursor-pointer text-lg font-bold">{title}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function Info({ uid, store, setStore }) {
  const [form, setForm] = useState({ name: store.name, phone: store.phone, wilaya: store.wilaya });
  const [message, setMessage] = useState("");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const data = { name: form.name.trim(), phone: form.phone.trim(), wilaya: Number(form.wilaya) };
    try {
      await updateDoc(doc(db, "stores", uid), data);
      setStore({ ...store, ...data });
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <input className="input" name="name" required maxLength={60} value={form.name} onChange={change} />
      <input className="input" name="phone" type="tel" required pattern="0[5-7][0-9]{8}" value={form.phone} onChange={change} />
      <select className="input" name="wilaya" value={form.wilaya} onChange={change}>
        {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
      </select>
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}

function Pixels({ uid }) {
  const { data, change, save, message } = useDoc(`stores/${uid}/config/pixels`, { facebook: "" });
  if (!data) return <p>{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="space-y-3">
      <input className="input" name="facebook" dir="ltr" inputMode="numeric" pattern="[0-9]{5,20}" placeholder="Facebook Pixel ID" value={data.facebook} onChange={change} />
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}

export default function Settings(props) {
  return (
    <div className="space-y-3">
      <Card title="🏪 معلومات المتجر"><Info {...props} /></Card>
      <Card title="🚚 أسعار الشحن (69 ولاية)"><Delivery uid={props.uid} /></Card>
      <Card title="📣 بيكسل الإعلانات"><Pixels uid={props.uid} /></Card>
      <button className="card w-full text-right text-lg font-bold" onClick={() => props.go("couriers")}>🔑 الربط مع شركات التوصيل ←</button>
    </div>
  );
}
