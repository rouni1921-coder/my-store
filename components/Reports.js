"use client";
import { useEffect, useState } from "react";
import { db, collection, doc, getDoc, getDocs } from "../lib/data";
import { ordersSince } from "../lib/loadOrders";
import { periodStart, report, STATUS } from "../lib/report";
import { readCache, writeCache } from "../lib/cache";
import Skeleton from "./Skeleton";
import WilayaStats from "./WilayaStats";
import { useReturn } from "../lib/useReturn";

const dz = (n) => Math.round(n).toLocaleString("fr-DZ") + " دج";
const periods = [[1, "اليوم"], [7, "7 أيام"], [30, "الشهر"]];

function Line({ points }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const xy = points.map((p, i) => [310 - (i * 300) / (points.length - 1), 90 - (p.value / max) * 75]);
  const path = xy.map((p, i) => (i ? "L" : "M") + p.join(" ")).join(" ");
  const label = (p) => new Date(p.at).toLocaleDateString("fr-DZ", { day: "numeric", month: "numeric" });
  return (
    <>
      <svg viewBox="0 0 320 100" className="w-full" role="img" aria-label={"منحنى المبيعات، أعلى قيمة " + dz(max)}>
        <path d="M10 90H310M10 52H310M10 15H310" stroke="#e9e3f5" fill="none" />
        <path d={`${path} L10 90 L310 90 Z`} fill="#ede4ff" />
        <path d={path} fill="none" stroke="#0f766c" strokeWidth="3" strokeLinejoin="round" />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#0f766c" />)}
      </svg>
      <div className="flex justify-between text-xs text-slate-500"><span>{label(points[0])}</span><span>أعلى: {dz(max)}</span><span>{label(points.at(-1))}</span></div>
    </>
  );
}

function Donut({ status, total }) {
  let offset = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 42 42" className="h-36 w-36 shrink-0" role="img" aria-label="دائرة نسبية لحالات الطلبيات">
        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f1edf9" strokeWidth="7" />
        {STATUS.map(([k, , color]) => {
          const part = total ? (status[k] * 100) / total : 0;
          const el = <circle key={k} cx="21" cy="21" r="15.915" fill="none" stroke={color} strokeWidth="7" strokeDasharray={`${part} ${100 - part}`} strokeDashoffset={25 - offset} />;
          offset += part;
          return part ? el : null;
        })}
        <text x="21" y="23.5" textAnchor="middle" fontSize="7" fontWeight="bold" fill="#142326">{total}</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1 text-sm">
        {STATUS.map(([k, label, color]) => (
          <li key={k} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
            <span className="flex-1">{label}</span>
            <b>{total ? Math.round((status[k] * 100) / total) : 0}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Bars({ hours }) {
  const max = Math.max(1, ...hours);
  const names = ["0-4", "4-8", "8-12", "12-16", "16-20", "20-24"];
  const peak = hours.indexOf(max);
  return (
    <>
      <p className="text-sm text-slate-500">{hours.some(Boolean) ? `الذروة بين ${names[peak]} (${max} طلبية)` : "لا توجد طلبيات في هذه الفترة"}</p>
      <div className="flex h-32 items-end gap-2">
        {hours.map((n, i) => (
          <div key={i} className="flex h-full flex-1 flex-col justify-end text-center text-xs">
            <span>{n || ""}</span>
            <div className="rounded-lg" style={{ height: `${(n / max) * 85}%`, minHeight: 3, background: n === max ? "#0f766c" : "#9ed5cd" }} />
          </div>
        ))}
      </div>
      <div className="flex gap-2 text-center text-xs text-slate-500" dir="ltr">{[...names].reverse().map((n) => <span key={n} className="flex-1">{n}</span>)}</div>
      <p className="mt-2 flex gap-4 text-xs"><span><b style={{ color: "#0f766c" }}>●</b> وقت الذروة</span><span><b style={{ color: "#9ed5cd" }}>●</b> باقي الأوقات</span></p>
    </>
  );
}

function Top({ title, rows, field, format, color }) {
  const max = Math.max(1, ...rows.map((r) => r[field]));
  return (
    <div className="card space-y-2">
      <p className="font-bold">{title}</p>
      {!rows.length && <p className="text-sm text-slate-500">لا توجد بيانات بعد.</p>}
      {rows.map((r) => (
        <div key={r.name} className="text-sm">
          <div className="flex justify-between gap-2"><span className="truncate">{r.name}</span><b style={{ color }}>{format(r[field])}</b></div>
          <div className="h-2 rounded-full" style={{ width: `${(r[field] / max) * 100}%`, background: color }} />
        </div>
      ))}
    </div>
  );
}

export default function Reports({ uid, go }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(() => readCache(uid + ":reports"));
  const [error, setError] = useState("");

  function load(force) {
    const cached = readCache(uid + ":reports");
    if (!force && cached && Date.now() - cached.at < 180000) return;
    Promise.all([
      ordersSince(uid, periodStart(30)),
      getDocs(collection(db, "stores", uid, "products")),
      getDoc(doc(db, "stores", uid, "private", "finance")),
    ]).then(([o, p, f]) => {
      const next = { ...o, at: Date.now(), products: p.docs.map((d) => ({ id: d.id, ...d.data() })), finance: f.data() || {} };
      writeCache(uid + ":reports", next, false);
      setData(next);
      setError("");
    }).catch((e) => setError("تعذر التحميل: " + e.code));
  }
  useEffect(() => { load(); }, [uid]);
  useReturn(() => load());

  if (!data) return error ? <p className="text-red-600">{error}</p> : <Skeleton rows={4} />;
  const r = report(data.orders, data.products, data.finance, days);
  const stat = (label, value, color) => (
    <div className="card"><p className="text-sm text-slate-500">{label}</p><p className="text-lg font-black" style={{ color }}>{value}</p></div>
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {periods.map(([d, label]) => (
          <button key={d} className={`btn2 flex-1 ${days === d ? "selected" : ""}`} aria-pressed={days === d} onClick={() => setDays(d)}>{label}</button>
        ))}
      </div>
      <button className="btn2 w-full" onClick={() => load(true)}>تحديث</button>
      {!data.complete && <p className="rounded-xl bg-amber-100 p-3 text-sm">الطلبيات كثيرة: الحساب من آخر 5000 طلبية فقط.</p>}
      <div className="card" style={{ background: r.net < 0 ? "#fef2f2" : "#ecfdf5" }}>
        <p className="text-sm">{r.net < 0 ? "الخسارة الصافية" : "الربح الصافي"}</p>
        <p className="text-3xl font-black" style={{ color: r.net < 0 ? "#dc2626" : "#059669" }} dir="ltr">{dz(r.net)}</p>
        <p className="text-xs text-slate-500">من الطلبيات المسلّمة، بعد سعر الشراء والتغليف وخسائر الروتور والإعلانات.</p>
      </div>
      {r.missing > 0 && (
        <button className="w-full rounded-xl bg-amber-100 p-3 text-start text-sm" onClick={() => go("stock")}>
          {r.missing} طلبية مسلّمة بلا سعر شراء ولم تدخل في الربح. أضف الأسعار من إدارة المخزون ←
        </button>
      )}
      <div className="grid grid-cols-2 gap-3">
        {stat("المبيعات المسلّمة", dz(r.sales), "#6d28d9")}
        {stat("في انتظار التسليم", dz(r.pending), "#d97706")}
        {stat("سعر شراء المبيعات", dz(r.cost), "#475569")}
        {stat("خسائر الروتور", dz(r.returnLoss), "#dc2626")}
        {stat("مصاريف الإعلانات", dz(r.ads), "#475569")}
        {stat("التغليف", dz(r.packaging), "#475569")}
        {stat("عدد الطلبيات", r.total, "#2563eb")}
      </div>
      <div className="card space-y-2"><p className="font-bold">منحنى المبيعات (مؤكدة ومسلّمة)</p><Line points={r.trend} /></div>
      <div className="card space-y-2"><p className="font-bold">حالة الطلبيات</p><Donut status={r.status} total={r.total} /></div>
      <div className="card space-y-2"><p className="font-bold">أوقات كثرة الطلبيات</p><Bars hours={r.hours} /></div>
      <WilayaStats orders={data.orders} products={data.products} finance={data.finance} days={days} />
      <Top title="الأكثر مبيعاً" rows={r.best} field="sold" format={(n) => n + " قطعة"} color="#0f766c" />
      <Top title="الأكثر ربحاً" rows={r.profitable} field="profit" format={dz} color="#059669" />
      <Top title="الأكثر إرجاعاً (روتور)" rows={r.mostReturned} field="returned" format={(n) => n + " قطعة"} color="#dc2626" />
    </div>
  );
}
