"use client";
import { useState } from "react";
import { wilayaReport } from "../lib/report";
import { wilayas } from "../lib/wilayas";

const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0);

const dz = (n) => Math.round(n).toLocaleString("fr-DZ") + " دج";
const FEW = 5; // أقل من هذا العدد من الطرود المنتهية لا يكفي للحكم على الولاية
const empty = { n: 0, ok: 0, back: 0, net: 0, missing: 0 };

// الطلبيات حسب الولاية، دون الملغاة والمنتجات الرقمية
export default function WilayaStats({ orders, products, finance, days }) {
  const [all, setAll] = useState(false);
  const [by, setBy] = useState("n");
  const { total, rows: found } = wilayaReport(orders, products, finance, days);
  const rows = wilayas.map((w) => ({ ...w, ...(found[w.code] || empty) }))
    // في ترتيب الربح تأتي الولايات بلا طلبيات في الآخر، لا قبل الخاسرة
    .sort((a, b) => (by === "net" ? !!b.n - !!a.n || b.net - a.net : 0) || b.n - a.n || a.code - b.code);
  const shown = all ? rows : rows.filter((r) => r.n);

  return (
    <div className="card space-y-3">
      <p className="font-bold">تحليلات الولايات</p>
      <div className="flex gap-2">
        {[["n", "الأكثر طلباً"], ["net", "الأكثر ربحاً"]].map(([k, label]) => (
          <button key={k} type="button" className={`btn2 flex-1 ${by === k ? "selected" : ""}`} aria-pressed={by === k} onClick={() => setBy(k)}>{label}</button>
        ))}
      </div>
      <p className="text-xs text-slate-500">ربح الولاية لا تُطرح منه مصاريف الإعلانات.</p>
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
          {r.ok + r.back > 0 && (
            <p className="flex justify-between gap-2 text-xs">
              <span><span>الربح الصافي</span> <b dir="ltr" style={{ color: r.net < 0 ? "#dc2626" : "#059669" }}>{dz(r.net)}</b></span>
              {r.ok + r.back < FEW && <span className="text-amber-600">بيانات قليلة</span>}
            </p>
          )}
          {r.missing > 0 && <p className="text-xs text-amber-600">أسعار شراء ناقصة، الربح غير كامل</p>}
        </div>
      ))}
      <button className="btn2 w-full" onClick={() => setAll(!all)}>{all ? "عرض الولايات النشطة فقط" : "عرض كل الولايات (69 ولاية)"}</button>
    </div>
  );
}
