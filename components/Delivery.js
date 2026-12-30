"use client";
import { useState } from "react";
import { useSynced } from "../lib/useSynced";
import { wilayas } from "../lib/wilayas";

export default function Delivery({ uid }) {
  const [all, setAll] = useState({ home: "", desk: "" });
  const { data: rates, setData: setRates, save, message, setMessage } = useSynced(`stores/${uid}/config/rates`, { home: {}, desk: {} });

  if (!rates) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;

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
