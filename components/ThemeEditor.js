"use client";
import { useState } from "react";
import { db, doc, serverTimestamp, setDoc } from "../lib/data";
import { uploadImage } from "../lib/image";
import { BLOCKS, CHOICES, THEME_KEYS, themeOf } from "../lib/theme";
import { Background, Button, Picture, Price, cardStyle } from "./StoreLook";

const sample = { name: "منتج تجريبي", price: 6000, sale: 4200 };

export function Upload({ uid, label, value, kind, onChange }) {
  const [state, setState] = useState("");
  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setState("busy");
    try {
      const url = await uploadImage(file, kind);
      // نسجل الرفع: إذا لم تُحفظ الصورة تُمسح بعد يومين
      setDoc(doc(db, "stores", uid, "uploads", url.split("/").pop().split(".")[0]), { url, at: serverTimestamp() }).catch(() => {});
      onChange(url);
      setState("");
    } catch (err) {
      setState("تعذر رفع الصورة: " + err.message);
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <label className="btn2 flex-1 cursor-pointer">
          {state === "busy" ? "جارٍ رفع الصورة..." : label}
          <input type="file" accept="image/*" className="hidden" disabled={state === "busy"} onChange={pick} />
        </label>
        {value && <button type="button" className="btn2 text-red-600" onClick={() => onChange("")}>حذف الصورة</button>}
      </div>
      {state && state !== "busy" && <p className="text-sm text-red-600">{state}</p>}
    </div>
  );
}

// store = تصميم المتجر (لصفحة الهبوط)، وبدونه نعدل المتجر نفسه
export default function ThemeEditor({ uid, value, store, set, product }) {
  const t = themeOf(store, value);
  const item = product || sample;
  const blocks = t.order.split(",");
  const move = (i, step) => {
    const next = [...blocks];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    set({ order: next.join(",") });
  };
  const color = (key, label) => (
    <label className="flex items-center justify-between gap-2 text-sm font-semibold">
      {label}
      <input type="color" className="sf-color" value={t[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  const chips = (key) => (
    <div className="space-y-1">
      <p className="text-sm font-bold">{CHOICES[key][0]}</p>
      <div className="flex flex-wrap gap-2">
        {CHOICES[key][1].map(([v, label]) => (
          <button type="button" key={v} className={`btn2 ${t[key] === v ? "selected" : ""}`} aria-pressed={t[key] === v} onClick={() => set({ [key]: v })}>{label}</button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="sf-preview">
        <Background t={t} preview />
        <div className="sf-preview-card relative rounded-2xl p-3 text-center" style={cardStyle(t)}>
          {product?.image ? <Picture t={t} product={item} width={500} /> : (
            <div className="relative mx-auto" style={{ width: t.imageSize + "%" }}>
              <div className={`sf-img ${t.imageShape} sf-empty`} />
            </div>
          )}
          <p data-raw className="mt-2 font-bold">{value.headline || item.name}</p>
          <Price t={t} product={item} />
          <Button t={t}>اطلب الآن</Button>
        </div>
      </div>

      <p className="font-bold">الخلفية</p>
      <Upload uid={uid} label="صورة خلفية من الهاتف" kind="background" value={value.bgImage} onChange={(bgImage) => set({ bgImage })} />
      {t.bgImage && (
        <label className="block text-sm font-semibold">تعتيم الصورة
          <input type="range" className="w-full" min="0" max="80" step="5" value={t.bgDim} onChange={(e) => set({ bgDim: e.target.value })} />
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        {color("bgColor", "لون الخلفية")}
        {color("cardColor", "لون البطاقة")}
        {color("textColor", "لون الكتابة")}
        {color("priceColor", "لون السعر")}
        {color("color", "لون الزر")}
        {color("badgeColor", "لون التخفيض")}
      </div>
      {chips("buttonShape")}
      <input className="input" maxLength={30} placeholder="كتابة الزر (مثال: اطلب الآن)" value={value.buttonText || ""} onChange={(e) => set({ buttonText: e.target.value })} />
      {chips("badge")}
      <input className="input" maxLength={12} placeholder="كتابة التخفيض (فارغ = النسبة %)" value={value.badgeText || ""} onChange={(e) => set({ badgeText: e.target.value })} />
      {chips("imageShape")}
      {chips("imageSize")}
      <div className="space-y-1">
        <p className="text-sm font-bold">ترتيب صفحة المنتج</p>
        {blocks.map((k, i) => (
          <div key={k} className="flex items-center gap-2">
            <span className="flex-1">{BLOCKS[k]}</span>
            <button type="button" className="btn2" aria-label="للأعلى" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
            <button type="button" className="btn2" aria-label="للأسفل" disabled={i === blocks.length - 1} onClick={() => move(i, 1)}>▼</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn2 w-full" onClick={() => set(Object.fromEntries(THEME_KEYS.map((k) => [k, ""])))}>
        {store ? "الرجوع إلى تصميم المتجر" : "الرجوع إلى الشكل الأصلي"}
      </button>
    </div>
  );
}
