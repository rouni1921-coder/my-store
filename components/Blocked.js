"use client";
import { useEffect, useState } from "react";
import { db, collection, deleteDoc, doc, getDocs } from "../lib/data";

export default function Blocked({ uid }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDocs(collection(db, "stores", uid, "blocked"))
      .then((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((e) => setError("تعذر التحميل: " + e.code));
  }, [uid]);

  async function unblock(id) {
    if (!confirm("إلغاء الحظر؟")) return;
    try {
      await deleteDoc(doc(db, "stores", uid, "blocked", id));
      setList((l) => l.filter((x) => x.id !== id));
    } catch (e) {
      setError("تعذر الإلغاء: " + e.code);
    }
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!list) return <p className="text-center">جارٍ التحميل...</p>;
  return (
    <div className="space-y-2">
      {list.length === 0 && <p className="text-center text-slate-500">لا يوجد زبائن محظورون.</p>}
      {list.map((c) => (
        <div key={c.id} className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate"><b data-raw>{c.name}</b> · <span dir="ltr">{c.phone}</span></p>
          <button className="btn2 shrink-0" onClick={() => unblock(c.id)}>إلغاء الحظر</button>
        </div>
      ))}
    </div>
  );
}
