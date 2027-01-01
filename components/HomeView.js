"use client";
import { useState } from "react";
import StoreArt from "./StoreArt";

const money = (n) => Math.round(n).toLocaleString("en-US");
const statuses = { new: "جديد", confirmed: "مؤكد", shipping: "قيد التوصيل", delivered: "مسلّمة", returned: "مرتجعة (روتور)", cancelled: "ملغى" };

// منحنى ناعم يمر بكل النقاط دون أن يتجاوزها
export function curve(points) {
  return points.reduce((path, [x, y], i) => {
    if (!i) return `M${x} ${y}`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return `${path} C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }, "");
}

function Chart({ days }) {
  const values = days.map((d) => d.value);
  const max = Math.max(...values), min = Math.min(...values);
  const points = values.map((v, i) => [12 + i * 46, max === min ? 60 : 90 - ((v - min) / (max - min)) * 72]);
  const path = curve(points);
  const end = points.at(-1);
  return (
    <div className="v2-chart" dir="ltr">
      <svg viewBox="0 0 300 104" role="img" aria-label="منحنى الربح لآخر 7 أيام">
        <defs>
          <linearGradient id="v2fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6d4ae0" stopOpacity="0.45" />
            <stop offset="1" stopColor="#6d4ae0" stopOpacity="0" />
          </linearGradient>
        </defs>
        {points.map(([x, y]) => <path key={x} d={`M${x} ${y}V102`} stroke="#fff" strokeOpacity="0.18" strokeDasharray="3 3" />)}
        <path d={`${path} V102 H${points[0][0]} Z`} fill="url(#v2fill)" />
        <path d={path} fill="none" stroke="#e0f2fe" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={end[0]} cy={end[1]} r="9" fill="#6d4ae0" opacity="0.35" />
        <circle cx={end[0]} cy={end[1]} r="4.5" fill="#fff" />
      </svg>
      <div className="v2-days">{days.map((d) => <span key={d.at}>{new Date(d.at).toLocaleDateString("ar-DZ", { weekday: "long" })}</span>)}</div>
    </div>
  );
}

const Badge = ({ value }) => value === null || value === undefined ? null : (
  <span className={`v2-badge ${value < 0 ? "down" : ""}`} dir="ltr">{value > 0 ? "+" : ""}{value}% {value < 0 ? "↘" : "↗"}</span>
);

export default function HomeView({ data, store, go, Icon }) {
  const [copied, setCopied] = useState(false);
  const path = "/s/" + store.slug;
  const url = (typeof location === "undefined" ? "" : location.origin) + path;
  const last = data.last;
  const stats = [
    ["orders", "الطلبات", data.orders, data.ordersChange],
    ["products", "المنتجات", data.products, null],
    ["user", "العملاء", data.customers, data.customersChange],
  ];
  return (
    <div className="v2-home">
      <section className="v2-profit">
        <div>
          <p className="v2-profit-title">{data.net < 0 ? "الخسارة الصافية" : "صافي الربح"}</p>
          <p className="v2-profit-value"><bdi dir="ltr">{money(data.net)}</bdi> دج</p>
          <Badge value={data.netChange} />
          <p className="v2-muted">آخر 7 أيام</p>
        </div>
        <Chart days={data.days} />
      </section>

      <div className="v2-stats">
        {stats.map(([icon, label, value, delta]) => (
          <button key={label} className="v2-card v2-stat" onClick={() => go(icon === "products" ? "products" : "orders")}>
            <span className="v2-tile"><Icon name={icon} /></span>
            <span className="v2-stat-label">{label}</span>
            <b>{money(value)}</b>
            <Badge value={delta} />
          </button>
        ))}
      </div>

      <section className="v2-card v2-link">
        <div className="v2-link-body">
        <div className="v2-row">
          <span className="v2-tile"><Icon name="link" /></span>
          <div><h2>رابط متجرك</h2><p className="v2-sub">شارك رابط متجرك مع عملائك</p></div>
        </div>
        <a className="v2-url" href={path} target="_blank" dir="ltr"><span data-raw>{url}</span><span aria-hidden="true">↗</span></a>
        <button className="v2-primary" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
        }}>{copied ? "تم النسخ ✅" : "نسخ الرابط"}</button>
        <a className="v2-secondary" href={path} target="_blank">فتح متجرك</a>
        </div>
        <StoreArt name={store.name || "Home Easy Life"} />
      </section>

      <h2 className="v2-heading">آخر طلب</h2>
      <section className="v2-card">
        {!last && <p className="v2-sub">لا توجد طلبيات في آخر 14 يوماً.</p>}
        {last && (
          <>
            <div className="v2-row">
              <span className="v2-tile"><Icon name="orders" /></span>
              <div className="v2-grow">
                <h2 data-raw>{last.name}</h2>
                <p className="v2-sub">{new Date(last.at).toLocaleString("ar-DZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
              </div>
              <div className="v2-end">
                <p className="v2-price"><bdi dir="ltr">{money(last.total)}</bdi> دج</p>
                <span className={`v2-badge ${["returned", "cancelled"].includes(last.status) ? "down" : ""}`}>{statuses[last.status]}</span>
              </div>
            </div>
            <a className="v2-whatsapp" href={"https://wa.me/213" + String(last.phone).replace(/^0/, "")} target="_blank">مراسلة العميل على واتساب</a>
          </>
        )}
      </section>
    </div>
  );
}
