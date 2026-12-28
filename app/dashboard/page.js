"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { isAdmin } from "../../lib/admin";
import { installApp } from "../../lib/install";
import StoreSetup from "../../components/StoreSetup";
import Overview from "../../components/Overview";
import Products from "../../components/Products";
import Orders from "../../components/Orders";
import Carts from "../../components/Carts";
import Design from "../../components/Design";
import Business from "../../components/Business";
import Couriers from "../../components/Couriers";
import Coupons from "../../components/Coupons";
import LandingPages from "../../components/LandingPages";
import Settings from "../../components/Settings";
import Subscription from "../../components/Subscription";

const sections = [
  ["home", "🏠", "الرئيسية", Overview],
  ["orders", "🧾", "الطلبات", Orders],
  ["carts", "🛒", "السلات المتروكة", Carts],
  ["products", "📦", "المنتجات", Products],
  ["design", "🎨", "تصميم المتجر وتخصيصه", Design],
  ["business", "📊", "إدارة الأعمال", Business],
  ["couriers", "🚚", "شركات التوصيل", Couriers],
  ["coupons", "🏷️", "القسائم والتخفيضات", Coupons],
  ["pages", "📄", "صفحات الهبوط", LandingPages],
  ["subscription", "💳", "الاشتراك والدفع", Subscription],
  ["settings", "⚙️", "الإعدادات", Settings],
];
const bottom = ["home", "orders", "products", "settings"];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("home");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) return router.replace("/login");
    setUser(u);
    try {
      const snap = await getDoc(doc(db, "stores", u.uid));
      if (snap.exists()) setStore(snap.data());
    } catch (e) {
      setError("تعذر قراءة المتجر: " + e.code);
    }
    setLoading(false);
  }), [router]);

  if (loading) return <p className="p-10 text-center">جارٍ التحميل...</p>;
  if (error) return <p className="p-10 text-center text-red-600">{error}</p>;
  if (!store?.slug) return <StoreSetup user={user} store={store} onDone={setStore} />;

  const [, , title, Current] = sections.find((s) => s[0] === tab);
  const path = "/s/" + store.slug;
  const go = (id) => { setTab(id); setOpen(false); scrollTo(0, 0); };

  return (
    <div className="min-h-screen md:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col overflow-y-auto border-l border-slate-200 bg-white p-4 transition-transform md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex items-center gap-2">
          <img src="/icon.svg" alt="" className="h-9 w-9 rounded-xl" />
          <p className="text-2xl font-black text-violet-800">Rouni</p>
        </div>
        <div className="my-4 rounded-2xl bg-violet-50 p-3">
          <p className="truncate font-bold">{store.name}</p>
          <div className="mt-2 flex gap-2 text-sm">
            <a className="btn2 flex-1 px-2" href={path} target="_blank">معاينة</a>
            <button className="btn2 flex-1 px-2" onClick={async () => {
              await navigator.clipboard.writeText(location.origin + path);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}>{copied ? "تم ✅" : "نسخ الرابط"}</button>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {sections.map(([id, icon, label]) => (
            <button key={id} onClick={() => go(id)}
              className={`flex items-center gap-3 rounded-xl p-3 text-right ${tab === id ? "bg-violet-700 font-bold text-white" : "text-slate-600"}`}>
              <span>{icon}</span>{label}
            </button>
          ))}
        </nav>
        <button className="btn mt-4 shrink-0" onClick={installApp}>📲 حمّل تطبيق المنصة</button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white p-3">
          <button className="btn2 px-3 md:hidden" aria-label="القائمة" onClick={() => setOpen(true)}>☰</button>
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          {isAdmin(user) && <Link href="/admin" className="btn2 text-sm">المدير العام</Link>}
          <button className="btn2 text-sm text-red-600" onClick={() => signOut(auth)}>خروج</button>
        </header>
        {store.active === false && (
          <p className="bg-red-100 p-3 text-center text-red-700">متجرك موقوف حالياً، تواصل مع إدارة المنصة.</p>
        )}
        <main className="mx-auto max-w-4xl p-4 pb-28">
          <Current uid={user.uid} user={user} store={store} setStore={setStore} go={go} />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white p-1 md:hidden">
        {sections.filter((s) => bottom.includes(s[0])).map(([id, icon, label]) => (
          <button key={id} onClick={() => go(id)}
            className={`flex flex-1 flex-col items-center rounded-xl p-1 text-xs ${tab === id ? "bg-violet-50 font-bold text-violet-700" : "text-slate-600"}`}>
            <span className="text-xl">{icon}</span>{label}
          </button>
        ))}
      </nav>
    </div>
  );
}
