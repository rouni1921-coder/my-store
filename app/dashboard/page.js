"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, getCountFromServer, getDoc, query, where } from "../../lib/data";
import { auth, db } from "../../lib/firebase";
import { isAdmin } from "../../lib/admin";
import { installApp } from "../../lib/install";
import Icon from "../../components/Icon";
import Drawer from "../../components/Drawer";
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
import Trash from "../../components/Trash";

const sections = [
  ["home", "الرئيسية", Overview],
  ["orders", "الطلبات", Orders],
  ["carts", "السلات المتروكة", Carts],
  ["products", "المنتجات", Products],
  ["design", "تصميم المتجر وتخصيصه", Design],
  ["business", "إدارة الأعمال", Business],
  ["couriers", "شركات التوصيل", Couriers],
  ["coupons", "القسائم والتخفيضات", Coupons],
  ["pages", "صفحات الهبوط", LandingPages],
  ["trash", "سلة المحذوفات", Trash],
  ["subscription", "الاشتراك والدفع", Subscription],
  ["settings", "الإعدادات", Settings],
];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("home");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [count, setCount] = useState(null);
  const [logo, setLogo] = useState("");

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    getCountFromServer(query(collection(db, "stores", uid, "orders"), where("status", "==", "new")))
      .then((s) => setCount(s.data().count)).catch(() => {});
    getDoc(doc(db, "stores", uid, "config", "design"))
      .then((s) => setLogo(s.data()?.logo || "")).catch(() => {});
  }, [uid, tab]);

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

  const [, title, Current] = sections.find((s) => s[0] === tab);
  const path = "/s/" + store.slug;
  const go = (id) => { setTab(id); setOpen(false); setMenu(false); scrollTo(0, 0); };

  async function share() {
    const url = location.origin + path;
    try {
      if (navigator.share) return await navigator.share({ title: store.name, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  const avatar = logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : store.name.slice(0, 1);
  const bar = [["home", "الرئيسية"], ["products", "المنتجات"], ["orders", "الطلبات"], ["couriers", "التوصيل"], ["business", "الأعمال"]];

  return (
    <div className="dash min-h-screen">
      <Drawer open={open} setOpen={setOpen}>
        <span className="mx-auto mb-3 block h-1.5 w-14 shrink-0 rounded-full bg-violet-900/25" />
        <div className="profile flex shrink-0 items-center gap-3 rounded-3xl p-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-700 text-2xl font-black text-white">{avatar}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-bold">{store.name}</span>
            <span className="block text-sm text-violet-900/60">المدير</span>
          </span>
          <button className="bubble" aria-label="مشاركة رابط المتجر" onClick={share}><Icon name="share" /></button>
        </div>

        <nav className="my-2 min-h-0 flex-1 overflow-y-auto">
          {sections.filter(([id]) => id !== "settings").map(([id, label]) => (
            <button key={id} onClick={() => go(id)} className={`item ${tab === id ? "active" : ""}`}>
              <span className="bubble"><Icon name={id} /></span>{label}
            </button>
          ))}
          <a className="item" href={path} target="_blank"><span className="bubble"><Icon name="link" /></span>{copied ? "تم النسخ ✅" : "عرض المتجر"}</a>
          <button className="item" onClick={installApp}><span className="bubble"><Icon name="products" /></span>حمّل تطبيق المنصة</button>
        </nav>
        <button onClick={() => go("settings")} className={`item shrink-0 border-t border-violet-900/15 ${tab === "settings" ? "active" : ""}`}>
          <span className="bubble"><Icon name="settings" /></span>الإعدادات
        </button>
      </Drawer>

      <header className="glass sticky top-0 z-20 mx-2 flex flex-wrap items-center gap-2 rounded-b-3xl p-3">
        <form className="order-last flex w-full overflow-hidden rounded-full border border-white/70 bg-white/60 md:order-none md:w-80"
          onSubmit={(e) => { e.preventDefault(); setSearch(e.target.q.value.trim()); go("orders"); }}>
          <input name="q" className="min-w-0 flex-1 bg-transparent px-4 py-2 outline-none" placeholder="البحث عن طلبية (هاتف أو اسم)" />
          <button className="bg-brand-700 px-4 text-white" aria-label="بحث"><Icon name="search" className="h-5 w-5" /></button>
        </form>
        <button className="btn2 text-sm font-bold text-brand-700" onClick={() => { setSearch(""); go("orders"); }}>
          {count ?? "…"} طلبية جديدة
        </button>
        <div className="relative mr-auto">
          <button className="bubble" aria-label="الحساب" onClick={() => setMenu(!menu)}><Icon name="user" /></button>
          {menu && (
            <div className="glass absolute left-0 top-14 z-30 w-56 space-y-2 rounded-2xl p-3">
              <p className="truncate text-sm text-slate-600" dir="ltr">{user.email}</p>
              <button className="btn2 w-full" onClick={() => go("settings")}>الإعدادات</button>
              {isAdmin(user) && <Link href="/admin" className="btn2 block">المدير العام</Link>}
              <button className="btn2 w-full text-red-600" onClick={() => signOut(auth)}>خروج</button>
            </div>
          )}
        </div>
      </header>
      {store.active === false && (
        <p className="bg-red-100 p-3 text-center text-red-700">متجرك موقوف حالياً، تواصل مع إدارة المنصة.</p>
      )}
      <main className="mx-auto max-w-5xl p-4 pb-32">
        {tab !== "settings" && tab !== "subscription" && <h1 className="mb-3 text-xl font-bold text-brand-900">{title}</h1>}
        <Current key={tab + search} uid={user.uid} user={user} store={store} setStore={setStore} go={go} search={search} />
        <p className="mt-6 text-center text-sm text-slate-500">© {new Date().getFullYear()} homez ezy life</p>
      </main>

      <nav className="bottombar">
        {bar.map(([id, label]) => (
          <button key={id} aria-label={label} className={tab === id ? "active" : ""} onClick={() => go(id)}><Icon name={id} /></button>
        ))}
        <button aria-label="القائمة" onClick={() => setOpen(true)}>
          <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-white/70 text-sm font-bold">{avatar}</span>
        </button>
      </nav>
    </div>
  );
}
