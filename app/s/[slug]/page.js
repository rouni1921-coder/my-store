"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { wilayas } from "../../../lib/wilayas";
import { loadCommunes } from "../../../lib/communes";
import { startPixel, startTikTok, track } from "../../../lib/pixel";

export default function Storefront() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [product, setProduct] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const s = await getDoc(doc(db, "slugs", slug.toLowerCase()));
        if (!s.exists()) return setError("المتجر غير موجود");
        const uid = s.data().uid;
        const [store, products, rates, design, pixels] = await Promise.all([
          getDoc(doc(db, "stores", uid)),
          getDocs(collection(db, "stores", uid, "products")),
          getDoc(doc(db, "stores", uid, "config", "rates")),
          getDoc(doc(db, "stores", uid, "config", "design")).catch(() => null),
          getDoc(doc(db, "stores", uid, "config", "pixels")).catch(() => null),
        ]);
        if (!store.exists() || store.data().active === false) return setError("هذا المتجر غير متاح حالياً");
        const list = products.docs.map((d) => ({ id: d.id, ...d.data() }));
        const wanted = list.find((p) => p.id === new URLSearchParams(location.search).get("p"));
        if (wanted) setProduct(wanted);
        startPixel(pixels?.data()?.facebook);
        startTikTok(pixels?.data()?.tiktok);
        setData({
          uid, store: store.data(), design: design?.data() || {},
          products: list,
          rates: { home: {}, desk: {}, ...rates.data() },
        });
      } catch {
        setError("تعذر تحميل المتجر");
      }
    })();
  }, [slug]);

  if (error) return <p className="p-10 text-center">{error}</p>;
  if (!data) return <p className="p-10 text-center">جارٍ التحميل...</p>;

  const color = data.design.color || "#5b21b6";

  return (
    <main className="mx-auto max-w-4xl p-4">
      {data.design.announcement && <p className="mb-3 rounded-xl p-2 text-center text-white" style={{ background: color }}>{data.design.announcement}</p>}
      {data.design.banner?.startsWith("https://") && <img src={data.design.banner} alt="" className="mb-3 max-h-60 w-full rounded-2xl object-cover" />}
      <h1 className="mb-4 text-center text-2xl font-black" style={{ color }}>{data.store.name}</h1>
      {product ? (
        <OrderForm key={product.id} data={data} product={product} color={color}
          extra={data.products.find((p) => p.id === product.bump && p.type === product.type)} back={() => setProduct(null)} />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {data.products.length === 0 && <p className="col-span-full text-center">لا توجد منتجات بعد.</p>}
          {data.products.map((p) => (
            <button key={p.id} onClick={() => { setProduct(p); scrollTo(0, 0); }} className="card p-2 text-right">
              {p.image && <img src={p.image} alt={p.name} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />}
              <p className="mt-2 font-bold">{p.name}</p>
              <p className="font-black text-violet-700">
                {p.sale || p.price} دج
                {p.sale > 0 && <s className="mr-2 text-sm font-normal text-slate-400">{p.price}</s>}
              </p>
              <span className="btn mt-2 p-2" style={{ background: color }}>اطلب الآن</span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}

function OrderForm({ data, product, extra, color, back }) {
  const [addExtra, setAddExtra] = useState(false);
  const digital = product.type === "digital";
  const [form, setForm] = useState({ name: "", phone: "", wilaya: "", commune: "", type: "home", qty: 1, website: "" });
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
  const fee = digital ? 0 : data.rates[form.type][form.wilaya];
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [page, setPage] = useState(null);
  const discount = coupon ? Math.floor((unitPrice * qty * coupon.percent) / 100) : 0;
  const bumpPrice = addExtra && extra ? product.bumpPrice : 0;
  const total = unitPrice * qty - discount + bumpPrice + (fee ?? 0);

  useEffect(() => {
    getDoc(doc(db, "stores", data.uid, "pages", product.id)).then((s) => setPage(s.data())).catch(() => {});
    track("ViewContent", { value: unitPrice, currency: "DZD" });
  }, [product.id]);

  async function applyCoupon() {
    setCoupon(null);
    const id = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(id)) return setCouponMessage("القسيمة غير صحيحة");
    const snap = await getDoc(doc(db, "stores", data.uid, "coupons", id)).catch(() => null);
    if (!snap?.exists() || !snap.data().active) return setCouponMessage("القسيمة غير صحيحة");
    setCoupon({ id, percent: snap.data().percent });
    setCouponMessage("تم تطبيق تخفيض " + snap.data().percent + "% ✅");
  }

  // حفظ السلة عند مغادرة خانة الهاتف
  function saveCart() {
    const phone = form.phone.trim();
    if (!/^0[5-7][0-9]{8}$/.test(phone)) return;
    setDoc(doc(db, "stores", data.uid, "carts", phone), {
      name: form.name.trim().slice(0, 60), phone, productId: product.id, productName: product.name, updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  async function submit(e) {
    e.preventDefault();
    if (form.website) return setDone(true); // فخ للبرامج الآلية
    if (fee === undefined) return setError("التوصيل غير متاح لهذا الاختيار");
    setBusy(true);
    setError("");
    const phone = form.phone.trim();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "orderLocks", data.uid + "_" + phone), { at: serverTimestamp() });
      batch.set(doc(collection(db, "stores", data.uid, "orders")), {
        productId: product.id, productName: product.name, qty, unitPrice, fee, total,
        coupon: coupon?.id || "", discount,
        ...(bumpPrice > 0 && { bumpName: extra.name, bumpPrice }),
        type: digital ? "digital" : form.type,
        wilaya: digital ? 0 : Number(form.wilaya),
        commune: digital ? "" : form.commune.trim(),
        name: form.name.trim(), phone, status: "new", createdAt: serverTimestamp(),
      });
      batch.delete(doc(db, "stores", data.uid, "carts", phone));
      await batch.commit();
      track("Purchase", { value: total, currency: "DZD" });
      setDone(true);
    } catch {
      setError("تعذر إرسال الطلب. إن طلبت قبل قليل فانتظر 10 دقائق، أو حدّث الصفحة.");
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

  return (
    <div className="mx-auto max-w-md space-y-3">
      <button className="btn2" onClick={back}>رجوع</button>
      <div className="card">
        {product.image && <img src={product.image} alt={product.name} className="w-full rounded-xl" />}
        <p className="mt-2 text-lg font-bold">{product.name}</p>
        {page?.headline && <p className="my-2 text-2xl font-black" style={{ color }}>{page.headline}</p>}
        <p className="whitespace-pre-line text-slate-600">{product.description}</p>
        {page?.points && (
          <ul className="mt-2 space-y-1">
            {page.points.split("\n").filter(Boolean).map((line, i) => <li key={i}>✅ {line}</li>)}
          </ul>
        )}
      </div>
      <form onSubmit={submit} className="card space-y-3">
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
        <select className="input" name="qty" value={form.qty} onChange={change}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>الكمية: {n}</option>)}
        </select>
        <div className="flex gap-2">
          <input className="input" dir="ltr" maxLength={20} placeholder="رمز القسيمة" value={code} onChange={(e) => { setCode(e.target.value); setCoupon(null); setCouponMessage(""); }} />
          <button type="button" className="btn2 shrink-0" onClick={applyCoupon}>تطبيق</button>
        </div>
        {couponMessage && <p className="text-sm">{couponMessage}</p>}
        {extra && (
          <label className="flex items-center gap-3 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50 p-3">
            <input type="checkbox" className="h-5 w-5" checked={addExtra} onChange={(e) => setAddExtra(e.target.checked)} />
            {extra.image && <img src={extra.image} alt="" className="h-14 w-14 rounded-lg object-cover" />}
            <span><b>أضف {extra.name}</b><br />بـ {product.bumpPrice} دج فقط</span>
          </label>
        )}
        <div className="rounded-xl bg-slate-100 p-3">
          <p>المنتج: {unitPrice * qty} دج</p>
          {discount > 0 && <p>التخفيض: -{discount} دج</p>}
          {bumpPrice > 0 && <p>{extra.name}: {bumpPrice} دج</p>}
          {!digital && <p>التوصيل: {!form.wilaya ? "اختر الولاية" : fee === undefined ? "غير متاح" : fee + " دج"}</p>}
          <p className="text-lg font-black">المجموع: {total} دج</p>
        </div>
        {error && <p className="text-red-600">{error}</p>}
        <button className="btn" style={{ background: color }} disabled={busy}>{busy ? "انتظر..." : "تأكيد الطلب (الدفع عند الاستلام)"}</button>
      </form>
    </div>
  );
}
