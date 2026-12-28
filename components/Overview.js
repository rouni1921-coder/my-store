"use client";
import { useEffect, useState } from "react";
import { collection, getCountFromServer, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";

export default function Overview({ uid, store }) {
  const [counts, setCounts] = useState(["…", "…", "…"]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const orders = collection(db, "stores", uid, "orders");
    Promise.all([
      getCountFromServer(orders),
      getCountFromServer(query(orders, where("status", "==", "new"))),
      getCountFromServer(collection(db, "stores", uid, "products")),
    ]).then((r) => setCounts(r.map((s) => s.data().count))).catch(() => setCounts(["-", "-", "-"]));
  }, [uid]);

  const path = "/s/" + store.slug;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-center">
        {["كل الطلبات", "طلبات جديدة", "المنتجات"].map((label, i) => (
          <div key={label} className="card">
            <p className="text-2xl font-black text-emerald-700">{counts[i]}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="card space-y-3">
        <p className="font-bold">رابط متجرك</p>
        <p dir="ltr" className="truncate text-slate-600">{path}</p>
        <div className="flex gap-2">
          <a className="btn2 flex-1" href={path} target="_blank">فتح المتجر</a>
          <button className="btn2 flex-1" onClick={async () => {
            await navigator.clipboard.writeText(location.origin + path);
            setCopied(true);
          }}>{copied ? "تم النسخ ✅" : "نسخ الرابط"}</button>
        </div>
      </div>
    </div>
  );
}
