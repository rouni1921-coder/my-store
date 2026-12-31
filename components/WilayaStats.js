"use client";
import { useState } from "react";
import { periodStart } from "../lib/report";
import { wilayas } from "../lib/wilayas";

const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);

// الطلبيات حسب الولاية، دون الملغاة والمنتجات الرقمية
export default function WilayaStats({ orders, days }) {
  const [all, setAll] = useState(false);
  const from = periodStart(days);
  const rows = wilayas.map((w) => ({ ...w, n: 0, ok: 0, back: 0 }));
  let total = 0;
  for (const o of orders) {
    const r = rows[o.wilaya - 1];
    if (!r || o.at < from || o.status === "cancelled" || o.type === "digital") continue;
    r.n++;
    total++;
    if (o.status === "delivered") r.ok++;
    if (o.status === "returned") r.back++;
  }
  rows.sort((a, b) => b.n - a.n || a.code - b.code);
  const shown = all ? rows : rows.filter((r) => r.n);

  return (
    <div className="card space-y-3">
      <p className="font-bold">تحليلات الولايات</p>
      {!total && <p className="text-sm text-slate-500">لا توجد طلبيات في هذه الفترة</p>}
      {shown.map((r) => (
        <div key={r.code} className="text-sm">
          <div className="flex justify-between gap-2">
            <b data-raw>{r.code}. {r.name}</b>
            <span><b>{r.n}</b> <span>طلبية</span> · {pct(r.n, total)}%</span>
          </div>
          <div className="my-1 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full" style={{ width: `${pct(r.n, total)}%`, background: "#0f766c" }} />
          </div>
          {r.ok + r.back > 0 && (
            <p className="flex gap-4 text-xs">
              <span style={{ color: "#059669" }}><span>مسلّمة</span> {r.ok} ({pct(r.ok, r.ok + r.back)}%)</span>
              <span style={{ color: "#dc2626" }}><span>مرتجعة (روتور)</span> {r.back} ({pct(r.back, r.ok + r.back)}%)</span>
            </p>
          )}
        </div>
      ))}
      <button className="btn2 w-full" onClick={() => setAll(!all)}>{all ? "عرض الولايات النشطة فقط" : "عرض كل الولايات (69 ولاية)"}</button>
    </div>
  );
}
