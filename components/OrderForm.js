"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { db, collection, doc, getDoc, serverTimestamp, setDoc, writeBatch } from "../lib/data";
import { wilayas } from "../lib/wilayas";
import { loadCommunes } from "../lib/communes";
import { keepClickIds, startPixel, startSnap, startTikTok, track } from "../lib/pixel";
import { cdn } from "../lib/image";
import { Picture, Price, cardStyle } from "./StoreLook";
import VideoPlayer from "./VideoPlayer";
import { validPhone } from "../lib/phone.mjs";
import { discountOf, offerFor, subtotalOf } from "../lib/pricing.mjs";
import { parseGallery } from "../lib/gallery.mjs";

export default function OrderForm({ data, product, extra, page, theme, back }) {
  const sending = useRef(false);
  const saved = useRef("");
  const [addExtra, setAddExtra] = useState(false);
  const digital = product.type === "digital";
  const landing = !!page?.gallery;
  const colors = page?.hideColor === "1" ? [] : product.colors || [];
  const sizes = page?.hideSize === "1" ? [] : product.sizes || [];
  const isPreview = () => new URLSearchParams(location.search).has("preview");
  const [form, setForm] = useState({ name: "", phone: "", wilaya: "", commune: "", type: "home", qty: 1, color: "", size: "", website: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [communes, setCommunes] = useState(null);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value, ...(e.target.name === "wilaya" && { commune: "" }) });

  useEffect(() => {
    if (!digital) loadCommunes().then(setCommunes).catch(() => setError("تعذر تحميل البلديات، حدّث الصفحة"));
  }, [digital]);

  const unitPrice = product.sale || product.price;
  const qty = Number(form.qty);
  const rate = digital ? 0 : data.rates[form.type][form.wilaya];
  const free = !digital && offerFor(product.offers, qty)?.free === true; // توصيل مجاني مع العرض
  const fee = free && rate !== undefined ? 0 : rate;
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const subtotal = subtotalOf(unitPrice, product.offers, qty);
  const discount = discountOf(coupon, subtotal);
  const bumpPrice = addExtra && extra ? product.bumpPrice : 0;
  const total = subtotal - discount + bumpPrice + (fee ?? 0);

  useEffect(() => {
    if (isPreview()) return;
    startPixel(data.pixels.facebook);
    startTikTok(data.pixels.tiktok);
    startSnap(data.pixels.snap);
    keepClickIds();
    track("ViewContent", { value: unitPrice, currency: "DZD" });
  }, [product.id]);

  // حفظ الرقم مباشرة بعد اكتماله، حتى لو أغلق الزبون الصفحة وهو في الخانة
  useEffect(() => {
    if (!validPhone(form.phone.trim()) || sending.current) return;
    const timer = setTimeout(saveCart, 800);
    return () => clearTimeout(timer);
  }, [form.phone]);

  async function applyCoupon() {
    setCoupon(null);
    const id = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(id)) return setCouponMessage("القسيمة غير صحيحة");
    const snap = await getDoc(doc(db, "stores", data.uid, "coupons", id)).catch(() => null);
    if (!snap?.exists() || !snap.data().active) return setCouponMessage("القسيمة غير صحيحة");
    const { percent, amount } = snap.data();
    setCoupon({ id, percent, amount });
    setCouponMessage("تم تطبيق تخفيض " + (amount ? amount + " دج" : percent + "%") + " ✅");
  }

  // حفظ السلة المتروكة
  function saveCart() {
    const phone = form.phone.trim();
    if (!validPhone(phone) || sending.current || isPreview()) return;
    const key = phone + form.name.trim();
    if (saved.current === key) return;
    saved.current = key;
    setDoc(doc(db, "stores", data.uid, "carts", phone), {
      name: form.name.trim().slice(0, 60), phone, productId: product.id, productName: product.name, updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  async function submit(e) {
    e.preventDefault();
    if (isPreview()) return setError("هذه معاينة، لا يُرسل الطلب");
    if (form.website) return setDone(true); // فخ للبرامج الآلية
    if (fee === undefined) return setError("التوصيل غير متاح لهذا الاختيار");
    if (!validPhone(form.phone.trim())) return setError("رقم الهاتف غير صحيح، اكتب رقمك الحقيقي (10 أرقام تبدأ بـ 05 أو 06 أو 07)");
    if (sending.current) return; // ضغطتان متتاليتان لا ترسلان طلبين
    sending.current = true;
    setBusy(true);
    setError("");
    const phone = form.phone.trim();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "orderLocks", data.uid + "_" + phone), { at: serverTimestamp() });
      const orderRef = doc(collection(db, "stores", data.uid, "orders"));
      batch.set(orderRef, {
        productId: product.id, productName: product.name, qty, unitPrice, fee, total,
        coupon: coupon?.id || "", discount,
        ...(free && { freeFee: rate }),
        ...(colors.length && { color: form.color }),
        ...(sizes.length && { size: form.size }),
        ...(bumpPrice > 0 && { bumpName: extra.name, bumpPrice }),
        type: digital ? "digital" : form.type,
        wilaya: digital ? 0 : Number(form.wilaya),
        commune: digital ? "" : form.commune.trim(),
        name: form.name.trim(), phone, status: "new", createdAt: serverTimestamp(),
      });
      batch.delete(doc(db, "stores", data.uid, "carts", phone));
      await batch.commit();
      track("Purchase", { value: total, currency: "DZD" }, orderRef.id, { facebook: data.pixels.fbOnConfirm, tiktok: data.pixels.ttOnConfirm });
      setDone(true);
    } catch (err) {
      setError(err.code === "too-many" ? "محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة."
        : err.code === "cooldown" ? "انتظر 30 ثانية ثم أعد المحاولة."
        : err.code === "limit" ? "وصلت إلى حد الطلبات، سنتصل بك بخصوص طلباتك."
        : "تعذر إرسال الطلب، حدّث الصفحة وأعد المحاولة.");
      sending.current = false;
      setBusy(false);
    }
  }

  if (done)
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <p className="text-xl font-bold">تم استلام طلبك ✅</p>
        <p>سنتصل بك لتأكيده.</p>
        <button className="btn" onClick={back}>رجوع للمتجر</button>
      </div>
    );

  const blocks = {
    image: ((product.image && !landing) || product.video) && (<>{!landing && <Picture t={theme} product={product} width={900} />}<VideoPlayer link={product.video} /></>),
    gallery: page?.gallery && (
      <div className="sf-gallery">
        {parseGallery(page.gallery).map((g, i) => (
          <img key={g.line} src={cdn(g.url, 828)} width={g.w} height={g.h} alt="" decoding="async" loading={i ? "lazy" : "eager"} />
        ))}
      </div>
    ),
    name: (<p data-raw className="text-lg font-bold">{product.name}</p>),
    headline: page?.headline && (<p className="text-2xl font-black" style={{ color: theme.color }}>{page.headline}</p>),
    price: (<div className="text-xl"><Price t={theme} product={product} /></div>),
    text: product.description && (<p className="whitespace-pre-line">{product.description}</p>),
    points: page?.points && (<ul className="space-y-1">{page.points.split("\n").filter(Boolean).map((line, i) => <li key={i}>✅ {line}</li>)}</ul>),
    note: page?.note && (<p className="whitespace-pre-line">{page.note}</p>),
    form: (
      <form id="sf-order" onSubmit={submit} className="card sf-form space-y-3">
        <input className="input" name="name" required maxLength={60} placeholder="الاسم الكامل" value={form.name} onChange={change} />
        <input className="input" name="phone" type="tel" required pattern="0[5-7][0-9]{8}" placeholder="رقم الهاتف" value={form.phone} onChange={change} onBlur={saveCart} />
        <p className="text-xs text-slate-500">قد يتصل بك البائع لإكمال طلبك.</p>
        <input className="hidden" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={change} />
        {!digital && (
          <>
            <select className="input" name="wilaya" required value={form.wilaya} onChange={change}>
              <option value="">اختر الولاية</option>
              {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
            </select>
            <select className="input" name="commune" required value={form.commune} onChange={change} disabled={!form.wilaya || !communes}>
              <option value="">{form.wilaya ? "اختر البلدية" : "اختر الولاية أولاً"}</option>
              {communes?.c[form.wilaya]?.map(([ar, fr]) => <option key={fr} value={ar}>{ar} - {fr}</option>)}
            </select>
            <select className="input" name="type" value={form.type} onChange={change}>
              <option value="home">التوصيل للمنزل</option>
              <option value="desk">التوصيل للمكتب (Stop Desk)</option>
            </select>
          </>
        )}
        {[[colors, "color", "اختر اللون"], [sizes, "size", "اختر المقاس"]].map(([list, field, label]) => list.length > 0 && (
          <select key={field} className="input" name={field} required value={form[field]} onChange={change}>
            <option value="">{label}</option>
            {list.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        ))}
        <select className="input" name="qty" value={form.qty} onChange={change}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>الكمية: {n}{offerFor(product.offers, n) ? ` · عرض ${offerFor(product.offers, n).price} دج${offerFor(product.offers, n).free && !digital ? " + توصيل مجاني" : ""}` : ""}</option>)}
        </select>
        {page?.hideCoupon !== "1" && <div className="flex gap-2">
          <input className="input" dir="ltr" maxLength={20} placeholder="رمز القسيمة" value={code} onChange={(e) => { setCode(e.target.value); setCoupon(null); setCouponMessage(""); }} />
          <button type="button" className="btn2 shrink-0" onClick={applyCoupon}>تطبيق</button>
        </div>}
        {couponMessage && <p className="text-sm">{couponMessage}</p>}
        {extra && (
          <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-3">
            <input type="checkbox" className="h-5 w-5" checked={addExtra} onChange={(e) => setAddExtra(e.target.checked)} />
            {extra.image && <img src={cdn(extra.image, 200)} loading="lazy" alt="" className="h-14 w-14 rounded-lg object-cover" />}
            <span><b>أضف {extra.name}</b><br />بـ {product.bumpPrice} دج فقط</span>
          </label>
        )}
        <div className="rounded-xl bg-slate-100 p-3">
          <p>المنتج: {subtotal} دج</p>
          {discount > 0 && <p>التخفيض: -{discount} دج</p>}
          {bumpPrice > 0 && <p>{extra.name}: {bumpPrice} دج</p>}
          {!digital && <p>التوصيل: {!form.wilaya ? "اختر الولاية" : fee === undefined ? "غير متاح" : free ? "مجاني 🎁" : fee + " دج"}</p>}
          <p className="text-lg font-black">المجموع: {total} دج</p>
        </div>
        {error && <p className="text-red-600">{error}</p>}
        <button className={`btn sf-btn sf-cta ${theme.buttonShape}`} style={{ background: theme.color }} disabled={busy}>{busy ? "انتظر..." : theme.buttonText || "تأكيد الطلب (الدفع عند الاستلام)"}</button>
      </form>
    ),
  };

  // العناصر المتتالية تجتمع في بطاقة واحدة، والاستمارة في بطاقتها
  const groups = [];
  // صفحة الهبوط: الصور ثم الاستمارة تحت آخر صورة مباشرة
  const order = landing ? ["gallery", "form", ...theme.order.split(",").filter((k) => k !== "gallery" && k !== "form")] : theme.order.split(",");
  for (const k of order) {
    const last = groups.at(-1);
    const alone = (x) => x === "form" || x === "gallery";
    if (alone(k) || !last || alone(last[0])) groups.push([k]);
    else last.push(k);
  }

  return (
    <div className="mx-auto max-w-md space-y-3">
      {!landing && <button className="btn2" onClick={back}>رجوع</button>}
      {groups.map((g) => g[0] === "form"
        ? <Fragment key="form">{blocks.form}</Fragment>
        : g[0] === "gallery" ? <Fragment key="gallery">{blocks.gallery}</Fragment>
        : g.some((k) => blocks[k]) && <div key={g[0]} className="card space-y-2" style={cardStyle(theme)}>{g.map((k) => <Fragment key={k}>{blocks[k]}</Fragment>)}</div>)}
      <div className="sf-sticky">
        <button type="button" className={`btn sf-btn sf-cta ${theme.buttonShape}`} style={{ background: theme.color }}
          onClick={() => document.getElementById("sf-order").scrollIntoView({ behavior: "smooth" })}>{theme.buttonText || "اطلب الآن"} · {total} دج</button>
      </div>
    </div>
  );
}
