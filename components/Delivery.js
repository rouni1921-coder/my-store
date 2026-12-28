"use client";
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { wilayas } from "../lib/wilayas";

export default function Delivery({ uid }) {
  const [rates, setRates] = useState(null);
  const [all, setAll] = useState({ home: "", desk: "" });
  const [message, setMessage] = useState("");
  const ref = () => doc(db, "stores", uid, "config", "rates");

  useEffect(() => {
    getDoc(ref())
      .then((s) => setRates({ home: {}, desk: {}, ...s.data() }))
      .catch((e) => setMessage("تعذر التحميل: " + e.code));
  }, [uid]);

  if (!rates) return <p className="text-center">{message || "جاري التحميل..."}</p>;

  function set(type, code, value) {
    const next = { ...rates[type] };
    if (value === "") delete next[code];
    else next[code] = Math.max(0, Math.round(Number(value)));
    setRates({ ...rates, [type]: next });
    setMessage("");
  }

  function fill() {
    const next = { home: { ...rates.home }, desk: { ...rates.desk } };
    for (const type of ["home", "desk"])
      if (all[type] !== "") wilayas.forEach((w) => (next[type][w.code] = Math.max(0, Math.round(Number(all[type])))));
    setRates(next);
    setMessage("اضغط حفظ لتثبيت الأسعار");
  }

  async function save() {
    try {
      await setDoc(ref(), rates);
      setMessage("تم الحفظ ✅");
    } catch (e) {
      setMessage("تعذر الحفظ: " + e.code);
    }
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-2">
        <p className="font-bold">سعر واحد لكل الولايات</p>
        <div className="flex gap-2">
          <input className="input" type="number" min="0" placeholder="للمنزل" value={all.home} onChange={(e) => setAll({ ...all, home: e.target.value })} />
          <input className="input" type="number" min="0" placeholder="للمكتب" value={all.desk} onChange={(e) => setAll({ ...all, desk: e.target.value })} />
          <button className="btn2" onClick={fill}>تطبيق</button>
        </div>
        <p className="text-sm text-slate-500">الخانة الفارغة تعني أن التوصيل غير متاح.</p>
      </div>
      <div className="card space-y-2">
        <div className="grid grid-cols-3 gap-2 text-sm font-bold"><p>الولاية</p><p>المنزل</p><p>المكتب</p></div>
        {wilayas.map((w) => (
          <div key={w.code} className="grid grid-cols-3 items-center gap-2 text-sm">
            <p>{w.code} - {w.name}</p>
            {["home", "desk"].map((t) => (
              <input key={t} className="input" type="number" min="0" value={rates[t][w.code] ?? ""} onChange={(e) => set(t, w.code, e.target.value)} />
            ))}
          </div>
        ))}
      </div>
      <div className="sticky bottom-20 md:bottom-4">
        {message && <p className="mb-1 rounded-lg bg-white p-2 text-center">{message}</p>}
        <button className="btn" onClick={save}>حفظ الأسعار</button>
      </div>
    </div>
  );
}
