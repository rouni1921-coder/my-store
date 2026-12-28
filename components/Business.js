"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase";

export default function Business({ uid }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDocs(query(collection(db, "stores", uid, "orders"), orderBy("createdAt", "desc"), limit(200)))
      .then((s) => setOrders(s.docs.map((d) => d.data())))
      .catch((e) => setError("تعذر التحميل: " + e.code));
  }, [uid]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!orders) return <p className="text-center">جارٍ التحميل...</p>;

  const count = (s) => orders.filter((o) => o.status === s).length;
  const sales = orders.filter((o) => o.status === "confirmed" || o.status === "shipping")
    .reduce((sum, o) => sum + o.total - o.fee, 0);
  const confirmed = count("confirmed") + count("shipping");
  const cards = [
    ["المبيعات المؤكدة (دون التوصيل)", sales.toLocaleString("fr-DZ") + " دج"],
    ["نسبة التأكيد", orders.length ? Math.round((confirmed * 100) / orders.length) + "%" : "-"],
    ["طلبات جديدة", count("new")],
    ["مؤكدة", count("confirmed")],
    ["قيد التوصيل", count("shipping")],
    ["ملغاة", count("cancelled")],
  ];
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">محسوبة من آخر 200 طلب.</p>
      <div className="grid grid-cols-2 gap-3">
        {cards.map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-xl font-black text-violet-700">{value}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
