"use client";
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

const companies = ["Yalidine", "ZR Express", "NOEST", "Maystro", "Ecotrack"];

export default function Couriers({ uid }) {
  const [keys, setKeys] = useState(null);
  const [message, setMessage] = useState("");
  const ref = () => doc(db, "stores", uid, "private", "couriers");

  useEffect(() => {
    getDoc(ref())
      .then((s) => setKeys(s.data() || {}))
      .catch((e) => setMessage("تعذر التحميل: " + e.code));
  }, [uid]);

  if (!keys) return <p className="text-center">{message || "جاري التحميل..."}</p>;

  const set = (name, field, value) => {
    setKeys({ ...keys, [name]: { ...keys[name], [field]: value } });
    setMessage("");
  };

  async function save(e) {
    e.preventDefault();
    try {
      await setDoc(ref(), keys);
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <p className="rounded-xl bg-amber-100 p-3 text-sm">المفاتيح تُحفظ فقط. إرسال الطلبات تلقائياً إلى شركات التوصيل لم يُفعّل بعد.</p>
      {companies.map((c) => (
        <div key={c} className="card space-y-2">
          <p className="font-bold">{c}</p>
          <input className="input" dir="ltr" placeholder="API ID" value={keys[c]?.id || ""} onChange={(e) => set(c, "id", e.target.value)} />
          <input className="input" dir="ltr" type="password" autoComplete="off" placeholder="API Token" value={keys[c]?.token || ""} onChange={(e) => set(c, "token", e.target.value)} />
        </div>
      ))}
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}
