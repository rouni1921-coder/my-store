"use client";
import { useRef, useState } from "react";
import { db, doc, serverTimestamp, setDoc } from "../lib/data";
import { cdn, uploadImage } from "../lib/image";
import { BLOCKS, CHOICES, FONTS, PRESETS, THEMES, THEME_KEYS, TRUST, radiusOf, shopClass, themeOf } from "../lib/theme";
import { Background, Badge, Button, Price, Trust, cardStyle, fontClass } from "./StoreLook";

const sample = { name: "منتج تجريبي", price: 7500, sale: 5250 };
const swatches = ["#4540d2", "#2563eb", "#16a34a", "#f97316", "#e11d48", "#0f172a"];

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
        <label className="cz-chip flex-1 cursor-pointer">
          {state === "busy" ? "جارٍ رفع الصورة..." : "＋ " + label}
          <input type="file" accept="image/*" className="hidden" disabled={state === "busy"} onChange={pick} />
        </label>
        {value && <button type="button" className="cz-chip" onClick={() => onChange("")}>حذف الصورة</button>}
      </div>
      {state && state !== "busy" && <p className="text-sm text-red-300">{state}</p>}
    </div>
  );
}

const Panel = ({ icon, title, hint, children }) => (
  <section className="cz-panel">
    <div className="cz-head"><span aria-hidden="true">{icon}</span><div><h3>{title}</h3>{hint && <p>{hint}</p>}</div></div>
    {children}
  </section>
);

// ترتيب بالسحب من المقبض، ومعه سهمان
function Sorter({ items, onChange }) {
  const [held, setHeld] = useState(null);
  const current = useRef(items);
  current.current = items;
  const move = (k, to) => {
    const list = current.current.filter((x) => x !== k);
    list.splice(to, 0, k);
    if (list.join() !== current.current.join()) { current.current = list; onChange(list); }
  };
  // نستمع على النافذة لأن السطر ينتقل من مكانه أثناء السحب
  function grab(k) {
    setHeld(k);
    const drag = (e) => {
      const row = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-block]");
      if (row) move(k, Number(row.dataset.block));
    };
    const drop = () => {
      setHeld(null);
      removeEventListener("pointermove", drag); removeEventListener("pointerup", drop); removeEventListener("pointercancel", drop);
    };
    addEventListener("pointermove", drag); addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  }
  return (
    <div className="space-y-2">
      {items.map((k, i) => (
        <div key={k} data-block={i} className={`cz-row ${held === k ? "held" : ""}`}>
          <span className="cz-grip" aria-hidden="true" onPointerDown={() => grab(k)}
          >⠿</span>
          <span className="flex-1">{BLOCKS[k]}</span>
          <button type="button" aria-label="للأعلى" disabled={i === 0} onClick={() => move(k, i - 1)}>▲</button>
          <button type="button" aria-label="للأسفل" disabled={i === items.length - 1} onClick={() => move(k, i + 1)}>▼</button>
        </div>
      ))}
    </div>
  );
}

// store = تصميم المتجر (لصفحة الهبوط)، وبدونه نعدل المتجر نفسه. identity = تبويب الهوية
export default function ThemeEditor({ uid, value, store, set, product, identity }) {
  const [tab, setTab] = useState("colors");
  const t = themeOf(store, value);
  const item = product || sample;
  const tabs = [["colors", "الألوان"], ["shapes", "الأشكال"], ["layout", "التخطيط"], ...(identity ? [["identity", "الهوية"]] : [])];
  const text = (key, label, max, extra) => (
    <label className="cz-field">{label}
      <input maxLength={max} value={value[key] || ""} onChange={(e) => set({ [key]: e.target.value })} {...extra} />
    </label>
  );
  const custom = (key, label) => (
    <label className="cz-color">
      <input type="color" value={t[key]} onChange={(e) => set({ [key]: e.target.value })} />
      {label}
    </label>
  );
  const visual = (key, draw) => (
    <div className="cz-options">
      {CHOICES[key][1].map(([v, label]) => (
        <button type="button" key={v} className={t[key] === v ? "on" : ""} aria-pressed={t[key] === v} onClick={() => set({ [key]: v })}>
          <span className="cz-shape">{draw(v)}</span>{label}
        </button>
      ))}
    </div>
  );
  const toggle = (key, label, hint, off = "0") => (
    <button type="button" role="switch" aria-checked={t[key] === "1"} className="cz-switch" onClick={() => set({ [key]: t[key] === "1" ? off : "1" })}>
      <span>{label}{hint && <small>{hint}</small>}</span><i />
    </button>
  );
  const trust = t.trust.split(",").filter((k) => TRUST[k]);

  return (
    <div className="cz space-y-3">
      <div className={`cz-preview ${shopClass(t)} ${fontClass(t)}`} style={{ "--sf-r": radiusOf(t) }}>
        <Background t={t} preview />
        <div className="sf-sample relative flex gap-3 p-3" style={cardStyle(t)}>
          <div className="relative w-2/5 shrink-0">
            {item.image ? <img src={cdn(item.image, 400)} alt="" className={`sf-img ${t.imageShape}`} /> : <div className={`sf-img sf-empty ${t.imageShape}`} />}
            <Badge t={t} product={item} />
          </div>
          <div className="min-w-0 flex-1">
            <p data-raw className="truncate font-bold">{value.headline || item.name}</p>
            <Price t={t} product={item} />
            <Button t={t}>اطلب الآن</Button>
          </div>
        </div>
        <div className="relative"><Trust t={t} /></div>
      </div>

      <div className="cz-tabs" role="tablist">
        {tabs.map(([id, label]) => (
          <button type="button" role="tab" key={id} aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "colors" && (
        <>
          <Panel icon="✨" title="ثيمات جاهزة">
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map(([name, colors]) => (
                <button type="button" key={name} className="cz-theme" data-raw onClick={() => set(colors)} style={{ background: colors.bgColor, color: colors.textColor }}>
                  <i style={{ background: colors.color }} />{name}
                </button>
              ))}
            </div>
          </Panel>
          <Panel icon="🔤" title="خط المتجر">
            <div className="flex flex-wrap gap-2">
              {FONTS.map(([id, label]) => (
                <button type="button" key={id} aria-pressed={t.font === id} className={`cz-chip flex-1 ${t.font === id ? "on" : ""} ${fontClass({ font: id })}`} onClick={() => set({ font: id })}>{label}</button>
              ))}
            </div>
          </Panel>
          <Panel icon="🎨" title="اللون الرئيسي" hint="لون الأزرار والعناوين">
            <div className="cz-swatches">
              {swatches.map((c) => (
                <button type="button" key={c} aria-label={c} aria-pressed={t.color === c} className={t.color === c ? "on" : ""} style={{ background: c }} onClick={() => set({ color: c })}>{t.color === c ? "✓" : ""}</button>
              ))}
              <input type="color" aria-label="لون آخر" value={t.color} onChange={(e) => set({ color: e.target.value })} />
            </div>
          </Panel>
          <Panel icon="🖼️" title="خلفية المتجر كله" hint="خلفية جاهزة أو صورتك">
            <div className="cz-presets">
              <button type="button" aria-label="لون سادة" className={!t.bgPreset && !t.bgImage ? "on" : ""} style={{ background: t.bgColor }} onClick={() => set({ bgPreset: "none", bgImage: "" })} />
              {Object.entries(PRESETS).map(([id, css]) => (
                <button type="button" key={id} aria-label={id} className={t.bgPreset === id && !t.bgImage ? "on" : ""} style={{ background: css }} onClick={() => set({ bgPreset: id, bgImage: "" })} />
              ))}
            </div>
            <Upload uid={uid} label="صورة خلفية من الهاتف" kind="background" value={value.bgImage} onChange={(bgImage) => set({ bgImage })} />
            {t.bgImage && (
              <label className="cz-field">تعتيم الصورة
                <input type="range" min="0" max="80" step="5" value={t.bgDim} onChange={(e) => set({ bgDim: e.target.value })} />
              </label>
            )}
          </Panel>
          <Panel icon="🖌️" title="ألوان التفاصيل">
            <div className="grid grid-cols-2 gap-2">
              {custom("bgColor", "الخلفية")}
              {custom("cardColor", "البطاقة")}
              {custom("textColor", "الكتابة")}
              {custom("priceColor", "السعر")}
              {custom("badgeColor", "التخفيض")}
            </div>
          </Panel>
        </>
      )}

      {tab === "shapes" && (
        <>
          <Panel icon="🃏" title="شكل البطاقة">
            <div className="flex gap-2">
              {CHOICES.cardStyle[1].map(([v, label]) => (
                <button type="button" key={v} aria-pressed={t.cardStyle === v} className={`cz-chip flex-1 ${t.cardStyle === v ? "on" : ""}`} onClick={() => set({ cardStyle: v })}>{label}</button>
              ))}
            </div>
            <label className="cz-field">استدارة الزوايا
              <input type="range" min="0" max="36" step="2" value={t.radius} onChange={(e) => set({ radius: e.target.value })} />
            </label>
            {toggle("pulse", "نبض زر الطلب")}
            {toggle("savings", "إظهار مبلغ التوفير", "يحسب من السعر قبل وبعد التخفيض")}
          </Panel>
          <Panel icon="🔘" title="شكل الأزرار">
            {visual("buttonShape", (v) => <i className={`cz-btnshape ${v}`} />)}
            {text("buttonText", "نص الزر", 30, { placeholder: "اطلب الآن" })}
          </Panel>
          <Panel icon="🏷️" title="شارة التخفيض" hint="النسبة تحسب تلقائياً من السعر">
            {visual("badge", (v) => v === "none" ? "✕" : <i className={`sf-badge ${v}`} style={{ position: "static", background: t.badgeColor, transform: "scale(.75)" }}>%30</i>)}
            {text("badgeText", "كتابة بدل النسبة (اختياري)", 12, { placeholder: "عرض خاص" })}
          </Panel>
          <Panel icon="📐" title="شكل الصورة">
            {visual("imageShape", (v) => <i className={`cz-imgshape ${v}`} />)}
            <p className="text-sm font-bold">حجم الصورة</p>
            {visual("imageSize", (v) => <i className="cz-imgshape square" style={{ width: v * 0.3 }} />)}
          </Panel>
        </>
      )}

      {tab === "layout" && (
        <>
          <Panel icon="↔️" title="التباعد">
            <div className="flex gap-2">
              {[["compact", "متقارب"], ["normal", "عادي"], ["wide", "واسع"]].map(([v, label]) => (
                <button type="button" key={v} aria-pressed={t.spacing === v} className={`cz-chip flex-1 ${t.spacing === v ? "on" : ""}`} onClick={() => set({ spacing: v })}>{label}</button>
              ))}
            </div>
          </Panel>
          <Panel icon="🚚" title="التوصيل والثقة">
            {text("deliveryText", "نص التوصيل", 80, { placeholder: "التوصيل خلال 24 إلى 72 ساعة" })}
            <div className="flex flex-wrap gap-2">
              {Object.entries(TRUST).map(([k, [icon, label]]) => (
                <button type="button" key={k} aria-pressed={trust.includes(k)} className={`cz-chip ${trust.includes(k) ? "on" : ""}`}
                  onClick={() => set({ trust: (trust.includes(k) ? trust.filter((x) => x !== k) : [...trust, k]).join(",") || "none" })}>{icon} {label}</button>
              ))}
            </div>
          </Panel>
          <Panel icon="⏳" title="عداد العرض" hint="يختفي بعد هذا اليوم، والسعر تغيره أنت">
            {text("offerEnds", "ينتهي يوم", 10, { type: "date" })}
            {value.offerEnds && <button type="button" className="cz-chip" onClick={() => set({ offerEnds: "" })}>إلغاء العداد</button>}
          </Panel>
          {identity && (
            <Panel icon="▦" title="عدد المنتجات في الصف">
              <div className="flex gap-2">
                {["1", "2"].map((n) => (
                  <button type="button" key={n} className={`cz-chip flex-1 ${t.columns === n ? "on" : ""}`} aria-pressed={t.columns === n} onClick={() => set({ columns: n })}>{n}</button>
                ))}
              </div>
            </Panel>
          )}
          <Panel icon="↕️" title="ترتيب صفحة المنتج" hint="اسحب من المقبض لإعادة الترتيب">
            <Sorter items={t.order.split(",")} onChange={(list) => set({ order: list.join(",") })} />
          </Panel>
        </>
      )}

      {tab === "identity" && identity && (
        <>
          {identity}
          <Panel icon="🛍️" title="إشعارات الشراء" hint="من طلبياتك المؤكدة في آخر 7 أيام فقط، بلا أسماء">
            {toggle("salesPopup", "إظهار الإشعار للزبائن", "إذا لا توجد طلبيات مؤكدة لا يظهر شيء")}
          </Panel>
        </>
      )}
      <button type="button" className="cz-chip w-full" onClick={() => set(Object.fromEntries(THEME_KEYS.map((k) => [k, ""])))}>
        {store ? "الرجوع إلى تصميم المتجر" : "الرجوع إلى الشكل الأصلي"}
      </button>
    </div>
  );
}
