"use client";
import { useEffect, useState } from "react";
import { db, collection, doc, getDocs, createDoc } from "../lib/data";
import { moveToTrash } from "../lib/trash";

export default function Coupons({ uid }) {
  const [list, setList] = useState([]);
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("");
  const [kind, setKind] = useState("percent");
  const [error, setError] = useState("");

  const load = () => getDocs(collection(db, "stores", uid, "coupons"))
    .then((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
    .catch((e) => setError("تعذر التحميل: " + e.code));
  useEffect(() => { load(); }, [uid]);

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      await createDoc(doc(db, "stores", uid, "coupons", code), { [kind]: Number(percent), active: true });
      setCode("");
      setPercent("");
      load();
    } catch (err) {
      setError(err.code === "already-exists" ? "هذا الكود موجود، احذفه أولاً أو اختر غيره" : "تعذر الحفظ: " + err.code);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={add} className="card space-y-3">
        <p className="font-bold">قسيمة جديدة</p>
        <input className="input" dir="ltr" required pattern="[A-Z0-9]{3,20}" placeholder="RAMADAN10" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().trim())} />
        <select className="input" value={kind} onChange={(e) => { setKind(e.target.value); setPercent(""); }}>
          <option value="percent">تخفيض بالنسبة %</option>
          <option value="amount">تخفيض بمبلغ ثابت دج</option>
        </select>
        <input className="input" type="number" min="1" max={kind === "percent" ? 90 : 1000000} step="1" required placeholder={kind === "percent" ? "نسبة التخفيض %" : "المبلغ دج"} value={percent} onChange={(e) => setPercent(e.target.value)} />
        {error && <p className="text-red-600">{error}</p>}
        <button className="btn">إضافة</button>
      </form>
      {list.map((c) => (
        <div key={c.id} className="card flex items-center justify-between">
          <p><b dir="ltr">{c.id}</b> · {c.amount ? c.amount + " دج" : c.percent + "%"}</p>
          <button className="btn2 text-red-600" onClick={async () => { try { await moveToTrash(uid, "coupons", c.id); load(); } catch (e) { setError("تعذر الحذف: " + e.code); } }}>حذف</button>
        </div>
      ))}
    </div>
  );
}
