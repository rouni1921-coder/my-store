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
  const [wide, setWide] = useState(true);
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

  function toggleMenu() {
    if (matchMedia("(min-width: 768px)").matches) setWide(!wide);
    else setOpen(true);
  }

  return (
    <div className="min-h-screen md:flex">
      {open && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col overflow-y-auto bg-brand-900 p-4 text-white transition-transform md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0 ${open ? "translate-x-0" : "translate-x-full"} ${wide ? "" : "md:hidden"}`}>
        <div className="flex items-center gap-2">
          <img src="/icon-192.png" alt="" className="h-16 w-16 rounded-2xl" />
          <p className="text-2xl font-black" dir="ltr">homez ezy life</p>
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-amber-300 bg-white text-3xl font-black text-brand-900">
            {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : store.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-center font-bold">{store.name}</p>
            <div className="mt-2 flex overflow-hidden rounded-full border border-violet-300">
              <a className="flex-1 p-2 text-center text-sm font-bold" href={path} target="_blank">{copied ? "تم النسخ ✅" : "عرض المتجر"}</a>
              <button className="bg-violet-300 px-3 text-brand-900" aria-label="مشاركة رابط المتجر" onClick={share}><Icon name="share" className="h-5 w-5" /></button>
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          {sections.map(([id, label]) => (
            <button key={id} onClick={() => go(id)}
              className={`flex items-center gap-4 rounded-xl px-3 py-4 text-right text-lg ${tab === id ? "bg-white/15 font-bold" : "text-violet-50 hover:bg-white/10"}`}>
              <Icon name={id} />{label}
            </button>
          ))}
        </nav>
        <button className="mt-4 shrink-0 border-t border-white/15 pt-5 pb-2 font-bold" onClick={installApp}>حمّل تطبيق المنصة</button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-2 bg-white p-3 shadow-sm">
          <button className="p-2 text-brand-700" aria-label="القائمة" onClick={toggleMenu}><Icon name="menu" className="h-7 w-7" /></button>
          <form className="order-last flex w-full overflow-hidden rounded-xl border-2 border-brand-700 md:order-none md:w-80"
            onSubmit={(e) => { e.preventDefault(); setSearch(e.target.q.value.trim()); go("orders"); }}>
            <input name="q" className="min-w-0 flex-1 px-3 py-2 outline-none" placeholder="البحث عن طلبية (هاتف أو اسم)" />
            <button className="bg-brand-700 px-4 text-white" aria-label="بحث"><Icon name="search" className="h-5 w-5" /></button>
          </form>
          <button className="mr-auto rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-brand-700" onClick={() => { setSearch(""); go("orders"); }}>
            {count ?? "…"} طلبية جديدة
          </button>
          <div className="relative">
            <button className="rounded-xl bg-violet-50 p-2 text-brand-700" aria-label="الحساب" onClick={() => setMenu(!menu)}><Icon name="user" /></button>
            {menu && (
              <div className="absolute left-0 top-12 w-56 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg">
                <p className="truncate text-sm text-slate-500" dir="ltr">{user.email}</p>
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
        <main className="mx-auto max-w-5xl p-4 pb-16">
          {tab !== "settings" && tab !== "subscription" && <h1 className="mb-3 text-xl font-bold text-brand-700">{title}</h1>}
          <Current key={tab + search} uid={user.uid} user={user} store={store} setStore={setStore} go={go} search={search} />
        </main>
        <p className="pb-4 text-center text-sm text-slate-500">© {new Date().getFullYear()} homez ezy life</p>
      </div>
    </div>
  );
}
