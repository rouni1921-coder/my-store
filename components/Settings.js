"use client";
import { useState } from "react";
import { db, doc, updateDoc } from "../lib/data";
import { sendPasswordResetEmail, signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import Icon from "./Icon";
import LangSwitch from "./LangSwitch";
import { clearCache } from "../lib/cache";
import { diff } from "../lib/diff";
import { wilayas } from "../lib/wilayas";
import { useDoc } from "../lib/useDoc";
import Delivery from "./Delivery";
import DrawerSettings from "./DrawerSettings";
import Integrations from "./Integrations";
import Blocked from "./Blocked";
import Pixels from "./Pixels";

function Appearance({ dark, toggleDark }) {
  return (
    <div className="flex gap-2">
      {[[false, "الوضع النهاري"], [true, "الوضع الليلي"]].map(([value, label]) => (
        <button key={label} className={`btn2 flex-1 ${dark === value ? "selected" : ""}`} aria-pressed={dark === value}
          onClick={() => dark !== value && toggleDark()}>{label}</button>
      ))}
    </div>
  );
}

function Info({ uid, store, setStore }) {
  const [form, setForm] = useState({ name: store.name, phone: store.phone, wilaya: store.wilaya });
  const [message, setMessage] = useState("");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  async function save(e) {
    e.preventDefault();
    const data = { name: form.name.trim(), phone: form.phone.trim(), wilaya: Number(form.wilaya) };
    try {
      const patch = diff({ name: store.name, phone: store.phone, wilaya: store.wilaya }, data);
      if (Object.keys(patch).length) await updateDoc(doc(db, "stores", uid), patch);
      setStore({ ...store, ...data });
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <input className="input" name="name" required maxLength={60} value={form.name} onChange={change} />
      <input className="input" name="phone" type="tel" required pattern="0[5-7][0-9]{8}" value={form.phone} onChange={change} />
      <select className="input" name="wilaya" value={form.wilaya} onChange={change}>
        {wilayas.map((w) => <option key={w.code} value={w.code}>{w.code} - {w.name}</option>)}
      </select>
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}

function Account({ user }) {
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-3">
      <p dir="ltr" className="text-center">{user.email}</p>
      <button className="btn" onClick={() => sendPasswordResetEmail(auth, user.email)
        .then(() => setMessage("أرسلنا رابط تغيير كلمة المرور إلى بريدك"))
        .catch(() => setMessage("تعذر الإرسال، حاول لاحقاً"))}>تغيير كلمة المرور</button>
      {message && <p className="text-center">{message}</p>}
    </div>
  );
}

function StoreLink({ store }) {
  return (
    <div className="space-y-3 text-center">
      <p dir="ltr" className="break-all">{location.origin}/s/{store.slug}</p>
      <a className="btn" href={"/s/" + store.slug} target="_blank">فتح المتجر</a>
    </div>
  );
}

// [المعرف، المجموعة، الأيقونة، العنوان، الوصف، المكون أو null للانتقال إلى القسم]
const cards = [
  ["language", "التطبيق", "link", "اللغة", "العربية أو English أو Français", LangSwitch],
  ["appearance", "التطبيق", "theme", "المظهر", "الوضع النهاري أو الليلي", Appearance],
  ["drawer", "التطبيق", "menu", "زر القائمة", "مكانه وشكله", DrawerSettings],
  ["updates", "التطبيق", "updates", "التحديثات", "ابحث عن إصدار جديد وثبّته", null],
  ["account", "الحساب", "user", "الحساب الشخصي", "معلومات الحساب وكلمة المرور", Account],
  ["subscription", "الحساب", "subscription", "إدارة الاشتراك", "مراجعة وتجديد اشتراكك في homez ezy life", null],
  ["info", "المتجر", "home", "معلومات المتجر", "الاسم والهاتف والولاية", Info],
  ["link", "المتجر", "share", "رابط المتجر الإلكتروني", "رابط متجرك لمشاركته مع الزبائن", StoreLink],
  ["design", "المتجر", "design", "تصميم المتجر", "اللوغو والألوان وصورة الغلاف", null],
  ["blocked", "المتجر", "user", "الزبائن المحظورون", "قائمة الحظر وإلغاؤه", Blocked],
  ["rates", "التوصيل", "couriers", "أسعار الشحن والتوصيل", "أسعار المنزل والمكتب لكل ولاية", ({ uid }) => <Delivery uid={uid} />],
  ["couriers", "التوصيل", "products", "الربط مع شركات التوصيل", "أشهر 10 شركات والإرسال التلقائي", null],
  ["integrations", "التوصيل", "link", "تيليغرام وجوجل شيت", "تنبيهات فورية ونسخ الطلبيات إلى جدولك", Integrations],
  ["pixels", "التسويق", "pixel", "بيكسل الإعلانات", "بيكسل فيسبوك وتيك توك وسناب شات", Pixels],
  ["coupons", "التسويق", "coupons", "القسائم والتخفيضات", "أكواد التخفيض للزبائن", null],
  ["pages", "التسويق", "pages", "صفحات الهبوط", "صفحة خاصة لكل منتج", null],
];
const groups = ["التطبيق", "الحساب", "المتجر", "التوصيل", "التسويق"];

// sub = الصفحة الفرعية المفتوحة، وهي جزء من سجل الشاشات حتى يرجع منها زر الهاتف
export default function Settings(props) {
  const selected = cards.find((c) => c[0] === props.sub && c[5]);

  if (selected) {
    const [, , , title, , Panel] = selected;
    return (
      <div className="space-y-3">
        <button className="btn2" onClick={() => history.back()}>→ كل الإعدادات</button>
        <div className="card space-y-4">
          <p className="text-lg font-bold text-brand-700">{title}</p>
          <Panel {...props} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-brand-900">الإعدادات</h1>
      {groups.map((g) => (
        <section key={g}>
          <h2 className="mb-2 px-2 text-sm font-bold text-slate-500">{g}</h2>
          <div className="card settings-group">
            {cards.filter((c) => c[1] === g).map((c) => (
              <button key={c[0]} className="settings-row" onClick={() => props.go(c[5] ? "settings" : c[0], c[5] && { sub: c[0] })}>
                <span className="v2-tile"><Icon name={c[2]} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{c[3]}</span>
                  <span className="block text-xs text-slate-500">{c[4]}</span>
                </span>
                <span className="settings-arrow" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      ))}
      <button className="card settings-logout" onClick={() => { clearCache(); signOut(auth); }}>تسجيل الخروج</button>
    </div>
  );
}
