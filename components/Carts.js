"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "../lib/data";
import { db } from "../lib/firebase";
import { moveToTrash } from "../lib/trash";

export default function Carts({ uid }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDocs(query(collection(db, "stores", uid, "carts"), orderBy("updatedAt", "desc"), limit(50)))
      .then((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((e) => setError("تعذر التحميل: " + e.code));
  }, [uid]);

  async function remove(id) {
    try {
      await moveToTrash(uid, "carts", id);
      setList((l) => l.filter((c) => c.id !== id));
    } catch (e) {
      setError("تعذر الحذف: " + e.code);
    }
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!list) return <p className="text-center">جارٍ التحميل...</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">زبائن كتبوا أرقامهم ولم يؤكدوا الطلب.</p>
      {list.length === 0 && <p className="card text-center">لا توجد سلات متروكة.</p>}
      {list.map((c) => (
        <div key={c.id} className="card flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{c.name || "بدون اسم"}</p>
            <p className="truncate text-sm text-slate-600">{c.productName}</p>
          </div>
          <a className="btn2" dir="ltr" href={"tel:" + c.phone}>{c.phone}</a>
          <button className="btn2 text-red-600" onClick={() => remove(c.id)}>حذف</button>
        </div>
      ))}
    </div>
  );
}
