// أجزاء شكل المتجر، تستعملها صفحة الزبون والمعاينة
import { cdn } from "../lib/image";

export function Background({ t, preview }) {
  const image = t.bgImage.startsWith("https://") && !/["\\)]/.test(t.bgImage) ? cdn(t.bgImage, 1280) : "";
  const dim = Math.min(80, Math.max(0, Number(t.bgDim) || 0)) / 100;
  const place = preview ? "absolute inset-0" : "fixed inset-0 -z-10";
  return (
    <div className={place} style={{ background: t.bgColor }} aria-hidden="true">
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
  </p>
);

export const cardStyle = (t) => ({ background: t.cardColor, color: t.textColor });
export const Button = ({ t, children }) => (
  <span className={`btn sf-btn ${t.buttonShape} mt-2 p-2`} style={{ background: t.color }}>{t.buttonText || children}</span>
);
