// أجزاء شكل المتجر، تستعملها صفحة الزبون والمعاينة
import { useEffect, useState } from "react";
import { Cairo, IBM_Plex_Sans_Arabic, Tajawal } from "next/font/google";
import { cdn } from "../lib/image";
import { PRESETS, TRUST } from "../lib/theme";
import { wilayas } from "../lib/wilayas";

const cairo = Cairo({ subsets: ["arabic", "latin"], preload: false });
const tajawal = Tajawal({ subsets: ["arabic", "latin"], weight: ["400", "700", "900"], preload: false });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "700"], preload: false });
export const fontClass = (t) => ({ cairo, tajawal, plex })[t.font]?.className || "";

export function Background({ t, preview }) {
  const image = t.bgImage.startsWith("https://") && !/["\\)]/.test(t.bgImage) ? cdn(t.bgImage, 1280) : "";
  const dim = Math.min(80, Math.max(0, Number(t.bgDim) || 0)) / 100;
  const place = preview ? "absolute inset-0" : "fixed inset-0 -z-10";
  return (
    <div className={place} style={{ background: PRESETS[t.bgPreset] || t.bgColor }} aria-hidden="true">
      {image && <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${image}")` }} />}
      {image && <div className="absolute inset-0" style={{ background: t.bgColor, opacity: dim }} />}
    </div>
  );
}

export function Badge({ t, product }) {
  if (t.badge === "none" || !(product.sale > 0 && product.sale < product.price)) return null;
  const percent = Math.round((1 - product.sale / product.price) * 100);
  return <span className={`sf-badge ${t.badge}`} style={{ background: t.badgeColor }}>{t.badgeText || `-${percent}%`}</span>;
}

export function Picture({ t, product, width }) {
  if (!product.image) return null;
  return (
    <div className="relative mx-auto" style={{ width: t.imageSize + "%" }}>
      <img src={cdn(product.image, width)} alt={product.name} loading="lazy" className={`sf-img ${t.imageShape}`} />
      <Badge t={t} product={product} />
    </div>
  );
}

export const Price = ({ t, product }) => (
  <p className="font-black" style={{ color: t.priceColor }}>
    {product.sale || product.price} دج
    {product.sale > 0 && <s className="mx-2 text-sm font-normal opacity-50">{product.price}</s>}
    {t.savings === "1" && product.sale > 0 && product.sale < product.price && <span className="sf-savings">وفّرت {product.price - product.sale} دج</span>}
  </p>
);

export const cardStyle = (t) => ({ background: t.cardColor + (t.cardStyle === "glass" ? "b8" : ""), color: t.textColor });
export const Button = ({ t, children }) => (
  <span className={`btn sf-btn sf-cta ${t.buttonShape} mt-2 p-2`} style={{ background: t.color }}>{t.buttonText || children}</span>
);

// شارات الثقة ونص التوصيل
export function Trust({ t }) {
  const list = t.trust.split(",").filter((k) => TRUST[k] && !(k === "delivery" && t.deliveryText));
  if (!list.length && !t.deliveryText) return null;
  return (
    <div className="sf-trust">
      {list.map((k) => <span key={k} style={cardStyle(t)}><i aria-hidden="true">{TRUST[k][0]}</i>{TRUST[k][1]}</span>)}
      {t.deliveryText && <p data-raw style={cardStyle(t)}>{t.deliveryText}</p>}
    </div>
  );
}

// عداد حقيقي حتى نهاية اليوم المحدد (بتوقيت الجزائر)، ويختفي بعده
export function Countdown({ t }) {
  const [now, setNow] = useState(null);
  const end = /^\d{4}-\d\d-\d\d$/.test(t.offerEnds) ? Date.parse(t.offerEnds + "T23:59:59+01:00") : 0;
  useEffect(() => {
    if (!end) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end]);
  if (!now || !(end > now)) return null;
  const s = Math.floor((end - now) / 1000);
  const parts = [["يوم", Math.floor(s / 86400)], ["ساعة", Math.floor(s / 3600) % 24], ["دقيقة", Math.floor(s / 60) % 60], ["ثانية", s % 60]];
  return (
    <div className="sf-count" style={cardStyle(t)}>
      <p>ينتهي العرض بعد</p>
      <div>{parts.map(([label, v]) => <span key={label}><b style={{ background: t.color }}>{String(v).padStart(2, "0")}</b>{label}</span>)}</div>
    </div>
  );
}

// زر واتساب عائم، يظهر فقط إذا كتب التاجر رقمه
export function WhatsApp({ t, raised }) {
  if (!/^0[5-7][0-9]{8}$/.test(t.whatsapp)) return null;
  return (
    <a className={`sf-wa ${raised ? "raised" : ""}`} href={"https://wa.me/213" + t.whatsapp.slice(1)} target="_blank" aria-label="واتساب">
      <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.300L3 21zM9 8.500c0 3.500 3 6.500 6.500 6.500l1-1.500-2-1-1 1c-1.200-.500-2.500-1.800-3-3l1-1-1-2L9 8.500z" />
      </svg>
    </a>
  );
}

// إشعار من طلبيات حقيقية مؤكدة فقط (الولاية والمنتج، بلا أسماء). كل واحد يظهر مرة
export function SalesPopup({ sales }) {
  const [i, setI] = useState(-1);
  useEffect(() => {
    if (!sales?.length) return;
    let step = 0, timer;
    const next = () => {
      setI(step % 2 ? -1 : step / 2);
      const wait = step % 2 ? 12000 : 5000;
      step++;
      if (step < sales.length * 2) timer = setTimeout(next, wait);
    };
    timer = setTimeout(next, 6000);
    return () => clearTimeout(timer);
  }, [sales]);
  const sale = sales?.[i];
  if (!sale) return null;
  const hours = Math.floor((Date.now() - sale.at) / 3600000);
  const ago = hours < 1 ? "منذ قليل" : hours < 24 ? `منذ ${hours} سا` : `منذ ${Math.floor(hours / 24)} يوم`;
  return (
    <div className="sf-pop" role="status">
      <span aria-hidden="true">🛍️</span>
      <p><b data-raw>زبون من {wilayas[sale.wilaya - 1]?.name || "الجزائر"} طلب {sale.product}</b><small>{ago}</small></p>
    </div>
  );
}
