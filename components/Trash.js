"use client";
import { useEffect, useState } from "react";
import { collection, getDocs } from "../lib/data";
import { db } from "../lib/firebase";
import { restoreFromTrash, TRASH_MS } from "../lib/trash";

const kinds = { products: "منتج", orders: "طلبية", coupons: "قسيمة", pages: "صفحة هبوط", carts: "سلة متروكة" };
const title = (e) => (e.kind === "coupons" ? e.ref : e.item.headline || e.item.name || e.item.productName || e.ref);
function left(e) {
  const hours = Math.ceil((e.deletedAt + TRASH_MS - Date.now()) / 3600000);
  return hours > 24 ? `${Math.floor(hours / 24)} يوم و ${hours % 24} ساعة` : `${hours} ساعة`;
}

export default function Trash({ uid }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = () => getDocs(collection(db, "stores", uid, "trash"))
    .then((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => b.deletedAt - a.deletedAt)))
    .catch((e) => setError("تعذر التحميل: " + e.code));
  useEffect(() => { load(); }, [uid]);

  async function restore(entry) {
    setError("");
    setBusy(entry.id);
    try {
      await restoreFromTrash(uid, entry);
      await load();
    } catch (e) {
      setError("تعذر الاسترجاع: " + (e.code || e.message));
    }
    setBusy("");
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">العناصر المحذوفة تبقى 3 أيام، ثم تُمسح نهائياً.</p>
      {error && <p className="text-red-600">{error}</p>}
      {list === null && !error && <p className="text-center">جارٍ التحميل...</p>}
      {list?.length === 0 && <p className="card text-center">السلة فارغة.</p>}
      {list?.map((e) => (
        <div key={e.id} className="card flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{title(e)}</p>
            <p className="text-sm text-slate-600">{kinds[e.kind]} · بقي {left(e)}</p>
          </div>
          <button className="btn2" disabled={!!busy} onClick={() => restore(e)}>{busy === e.id ? "..." : "استرجاع"}</button>
        </div>
      ))}
    </div>
  );
}
