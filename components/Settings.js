"use client";
import { useState } from "react";
import { db, doc, updateDoc } from "../lib/data";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../lib/firebase";
import Icon from "./Icon";
import { diff } from "../lib/diff";
import { wilayas } from "../lib/wilayas";
import { useDoc } from "../lib/useDoc";
import Delivery from "./Delivery";
import DrawerSettings from "./DrawerSettings";
import Integrations from "./Integrations";
import Blocked from "./Blocked";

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

function Pixels({ uid }) {
  const { data, change, save, message } = useDoc(`stores/${uid}/config/pixels`, { facebook: "", tiktok: "" });
  if (!data) return <p>{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="space-y-3">
      <input className="input" name="facebook" dir="ltr" inputMode="numeric" pattern="[0-9]{5,20}" placeholder="Facebook Pixel ID" value={data.facebook} onChange={change} />
      <input className="input" name="tiktok" dir="ltr" pattern="[A-Za-z0-9]{10,40}" placeholder="TikTok Pixel ID" value={data.tiktok} onChange={change} />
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
  ["account", "الحساب", "user", "الحساب الشخصي", "معلومات الحساب وكلمة المرور", Account],
  ["drawer", "الحساب", "menu", "المظهر والقائمة الجانبية", "شكل المقبض ولونه وحجمه وجهته", DrawerSettings],
  ["subscription", "الحساب", "subscription", "إدارة الاشتراك", "مراجعة وتجديد اشتراكك في homez ezy life", null],
  ["info", "المتجر", "home", "معلومات المتجر", "الاسم والهاتف والولاية", Info],
  ["link", "المتجر", "link", "رابط المتجر الإلكتروني", "رابط متجرك لمشاركته مع الزبائن", StoreLink],
  ["design", "المتجر", "design", "تصميم المتجر", "اللوغو والألوان وصورة الغلاف", null],
  ["rates", "التوصيل", "couriers", "أسعار الشحن والتوصيل", "أسعار المنزل والمكتب لكل ولاية", ({ uid }) => <Delivery uid={uid} />],
  ["couriers", "التوصيل", "products", "الربط مع شركات التوصيل", "أشهر 10 شركات والإرسال التلقائي", null],
  ["blocked", "المتجر", "user", "الزبائن المحظورون", "قائمة الحظر وإلغاؤه", Blocked],
  ["integrations", "التوصيل", "link", "تيليغرام وجوجل شيت", "تنبيهات فورية ونسخ الطلبيات إلى جدولك", Integrations],
  ["pixels", "التسويق", "pixel", "بيكسل الإعلانات", "بيكسل فيسبوك وتيك توك", Pixels],
  ["coupons", "التسويق", "coupons", "القسائم والتخفيضات", "أكواد التخفيض للزبائن", null],
  ["pages", "التسويق", "pages", "صفحات الهبوط", "صفحة خاصة لكل منتج", null],
];
const groups = ["الحساب", "المتجر", "التوصيل", "التسويق"];

export default function Settings(props) {
  const [group, setGroup] = useState("الكل");
  const [selected, setSelected] = useState(null);

  if (selected) {
    const [, , , title, , Panel] = selected;
    return (
      <div className="space-y-3">
        <button className="btn2" onClick={() => setSelected(null)}>→ كل الإعدادات</button>
        <div className="card space-y-4">
          <p className="text-lg font-bold text-brand-700">{title}</p>
          <Panel {...props} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <h1 className="text-lg font-bold text-brand-700">الإعدادات</h1>
        <p className="text-slate-600">قم بإدارة إعدادات متجرك وتخصيص تجربة زبائنك</p>
      </div>
      <div className="card flex gap-1 overflow-x-auto p-0">
        {["الكل", ...groups].map((g) => (
          <button key={g} onClick={() => setGroup(g)}
            className={`shrink-0 border-b-2 px-5 py-3 ${group === g ? "border-brand-700 bg-violet-50 font-bold text-brand-700" : "border-transparent text-slate-600"}`}>{g}</button>
        ))}
      </div>
      {groups.filter((g) => group === "الكل" || group === g).map((g) => (
        <section key={g}>
          <h2 className="mb-2 font-bold text-brand-700">{g}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.filter((c) => c[1] === g).map((c) => (
              <button key={c[0]} className="card flex items-start gap-3 text-start hover:border-brand-700" onClick={() => (c[5] ? setSelected(c) : props.go(c[0]))}>
                <span className="rounded-xl bg-violet-50 p-3 text-brand-700"><Icon name={c[2]} /></span>
                <span>
                  <span className="block font-bold text-brand-700">{c[3]}</span>
                  <span className="block text-sm text-slate-500">{c[4]}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
