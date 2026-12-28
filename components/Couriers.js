"use client";
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

// [الاسم، عنوان الخانة الأولى، عنوان الخانة الثانية]
const companies = [
  ["Yalidine", "API ID", "API Token"],
  ["ZR Express", "Key", "Token"],
  ["NOEST", "User GUID", "API Token"],
  ["Ecotrack", null, "API Token"],
  ["Maystro", null, "API Token"],
];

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
      <p className="rounded-xl bg-amber-100 p-3 text-sm">جرّب أولاً بطلبية واحدة وتأكد من ظهورها في حساب الشركة. الإرسال إلى Maystro غير مدعوم بعد.</p>
      {companies.map(([c, idLabel, tokenLabel]) => (
        <div key={c} className="card space-y-2">
          <p className="font-bold">{c}</p>
          {idLabel && <input className="input" dir="ltr" placeholder={idLabel} value={keys[c]?.id || ""} onChange={(e) => set(c, "id", e.target.value.trim())} />}
          {c === "Ecotrack" && <input className="input" dir="ltr" placeholder="اسم نطاق شركتك: xxxx من xxxx.ecotrack.dz" value={keys[c]?.domain || ""} onChange={(e) => set(c, "domain", e.target.value.trim().toLowerCase())} />}
          <input className="input" dir="ltr" type="password" autoComplete="off" placeholder={tokenLabel} value={keys[c]?.token || ""} onChange={(e) => set(c, "token", e.target.value.trim())} />
        </div>
      ))}
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}
