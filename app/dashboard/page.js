"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { db, collection, doc, documentId, getCountFromServer, getDoc, getDocs, limit, orderBy, query, where } from "../../lib/data";
import { auth } from "../../lib/firebase";
import { isAdmin } from "../../lib/admin";
import { installApp } from "../../lib/install";
import Icon from "../../components/Icon";
import Drawer from "../../components/Drawer";
import NavBar from "../../components/NavBar";
import StoreSetup from "../../components/StoreSetup";
import Overview from "../../components/Overview";
import Products from "../../components/Products";
import Orders from "../../components/Orders";
import Carts from "../../components/Carts";
import Design from "../../components/Design";
import Reports from "../../components/Reports";
import Stock from "../../components/Stock";
import Couriers from "../../components/Couriers";
import Coupons from "../../components/Coupons";
import LandingPages from "../../components/LandingPages";
import Settings from "../../components/Settings";
import Subscription from "../../components/Subscription";
import Trash from "../../components/Trash";
import { clearCache, packOrder, readCache, writeCache } from "../../lib/cache";
import Skeleton from "../../components/Skeleton";
import HomeV2 from "../../components/HomeV2";
import ThemeToggle from "../../components/ThemeToggle";
import { HOME, depth, pushView, readView } from "../../lib/nav";
import Updates from "../../components/Updates";
import { featureOn, readPreview, savePreview } from "../../lib/features";
import VerifyEmail from "../../components/VerifyEmail";

// نفس ترتيب القائمة المعتاد، والإضافات تحت الخط
const sections = [
  ["home", "الرئيسية", Overview],
  ["orders", "الطلبات", Orders],
  ["carts", "الطلبات المتروكة", Carts],
  ["products", "المنتجات", Products],
  ["design", "تصميم المتجر", Design],
  ["stock", "إدارة المخزون", Stock],
  ["couriers", "شركات التوصيل", Couriers],
  ["reports", "التقارير والإحصائيات", Reports],
  ["pages", "صفحات الهبوط", LandingPages],
  ["settings", "الإعدادات", Settings],
  ["coupons", "القسائم والتخفيضات", Coupons],
  ["trash", "سلة المحذوفات", Trash],
  ["subscription", "الاشتراك والدفع", Subscription],
];
const MAIN = 10;
const updates = ["updates", "التحديثات", Updates];
const tabs = [["house", "الرئيسية"], ["orders", "الطلبات"], ["products", "المنتجات"], ["settings", "الإعدادات"]];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState(HOME);
  const { tab, search } = view;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const [count, setCount] = useState(null);
  const [suspects, setSuspects] = useState(0);
  const [logo, setLogo] = useState("");
  const [preview, setPreview] = useState({});
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setPreview(readPreview());
    try { setDark(localStorage.getItem("dark") === "1"); } catch {}
  }, []);
  const toggleDark = () => {
    try { localStorage.setItem("dark", dark ? "0" : "1"); } catch {}
    setDark(!dark);
  };

  // رجوع الهاتف: يغلق القائمة المفتوحة أولاً، ثم يرجع للشاشة السابقة
  const overlay = useRef(false);
  overlay.current = open || menu;
  useEffect(() => {
    setView(readView());
    const pop = () => { setView(readView()); setOpen(false); setMenu(false); };
    addEventListener("popstate", pop);
    // يناديها تطبيق أندرويد: true تعني أننا تولينا الرجوع
    window.appBack = () => {
      if (overlay.current) { setOpen(false); setMenu(false); return true; }
      if (depth() > 0) { history.back(); return true; }
      return false;
    };
    return () => { removeEventListener("popstate", pop); delete window.appBack; };
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    setCount((c) => c ?? readCache(uid + ":new"));
    setLogo((l) => l || readCache(uid + ":logo") || "");
    if (tab === "home" || tab === "orders") getCountFromServer(query(collection(db, "stores", uid, "orders"), where("status", "==", "new")))
      .then((s) => { writeCache(uid + ":new", s.data().count); setCount(s.data().count); }).catch(() => {});
    if (tab === "home" || tab === "orders") getCountFromServer(query(collection(db, "stores", uid, "orders"), where("status", "==", "new"), where("suspicious", "==", true)))
      .then((s) => setSuspects(s.data().count)).catch(() => {});
    if (tab === "home") getDoc(doc(db, "stores", uid, "config", "design"))
      .then((s) => { writeCache(uid + ":logo", s.data()?.logo || ""); setLogo(s.data()?.logo || ""); }).catch(() => {});
  }, [uid, tab]);

  // نحضّر أول صفحة من الطلبات والمنتجات قبل فتحها
  const ready = !!store?.slug;
  useEffect(() => {
    if (!uid || !ready) return;
    const prefetch = async (name, parts, pack) => {
      if (readCache(uid + ":" + name)) return;
      const snap = await getDocs(query(collection(db, "stores", uid, name), ...parts, limit(20)));
      writeCache(uid + ":" + name, snap.docs.map((d) => pack({ id: d.id, ...d.data() })));
    };
    const timer = setTimeout(() => {
      prefetch("orders", [orderBy("createdAt", "desc")], packOrder).catch(() => {});
      prefetch("products", [orderBy(documentId())], (p) => p).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [uid, ready]);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) { clearCache(); return router.replace("/login"); }
    setUser(u);
    const key = u.uid + ":store";
    const cached = readCache(key);
    if (cached) { setStore(cached); setLoading(false); }
    try {
      const snap = await getDoc(doc(db, "stores", u.uid));
      if (snap.exists()) {
        const { createdAt, ...data } = snap.data();
        writeCache(key, data);
        setStore(data);
      }
    } catch (e) {
      if (!cached) setError("تعذر قراءة المتجر: " + e.code);
    }
    setLoading(false);
  }), [router]);

  if (loading) return <div className="dash min-h-screen p-4"><Skeleton rows={5} /></div>;
  if (user && !user.emailVerified) return <VerifyEmail user={user} />;
  if (error) return <p className="p-10 text-center text-red-600">{error}</p>;
  if (!store?.slug) return <StoreSetup user={user} store={store} onDone={setStore} />;

  const admin = isAdmin(user);
  const v2 = featureOn("home2", admin, preview);
  const [, title, found] = [...sections, updates].find((s) => s[0] === tab);
  const Current = v2 && tab === "home" ? HomeV2 : found;
  const changePreview = (next) => { savePreview(next); setPreview(next); };
  const path = "/s/" + store.slug;
  const go = (id, extra) => {
    const next = { ...HOME, tab: id, ...extra };
    if (pushView(next)) setView(next);
    setOpen(false); setMenu(false); scrollTo(0, 0);
  };

  async function share() {
    const url = location.origin + path;
    try {
      if (navigator.share) return await navigator.share({ title: store.name, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  const item = ([id, label]) => (
    <button key={id} onClick={() => go(id)} className={`item ${tab === id ? "active" : ""}`}>
      <span className="item-icon"><Icon name={id} className="h-6 w-6" /></span>{label}
    </button>
  );

  return (
    <div className={`dash min-h-screen ${v2 ? "v2" : ""} ${v2 && dark ? "night" : ""}`}>
      <Drawer open={open} setOpen={setOpen} footer={item(sections.find((s) => s[0] === "settings"))}>
        <div className="drawer-card">
        <div className="flex items-center gap-2">
          <img src="/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
          <p className="text-xl font-black" dir="ltr">homez ezy life</p>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-amber-300 bg-white text-3xl font-black text-brand-900">
            {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : store.name.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <p data-raw className="truncate text-center text-lg font-bold">{store.name}</p>
            <div className="mt-2 flex overflow-hidden rounded-full border-2 border-violet-200">
              <a className="flex-1 p-2 text-center text-sm font-bold" href={path} target="_blank">{copied ? "تم النسخ ✅" : "‹ زيارة المتجر"}</a>
              <button className="bg-violet-200 px-4 text-brand-900" aria-label="مشاركة رابط المتجر" onClick={share}><Icon name="share" className="h-5 w-5" /></button>
            </div>
          </div>
        </div>
        </div>
        <nav className="flex flex-col gap-1">
          {sections.slice(0, MAIN).filter((s) => s[0] !== "settings").map(item)}
          <span className="my-2 border-t border-slate-900/10" />
          {sections.slice(MAIN).map(item)}
          {item(updates)}
        </nav>
        <button className="mt-4 shrink-0 border-t border-slate-900/10 pt-4 pb-2 font-bold" onClick={installApp}>حمّل تطبيق المنصة</button>
      </Drawer>

      {v2 && tab === "design" ? null : v2 ? (
        <header className="v2-header">
          <p className="v2-brand" dir="ltr"><span className="v2-tile"><Icon name="house" /></span>Home Easy Life</p>
          <div className="v2-actions" dir="ltr">
            <button className="v2-tile v2-bell" aria-label="طلبية جديدة" onClick={() => go("orders")}>
            <Icon name="bell" />{count > 0 && <i>{count}</i>}
          </button>
            <ThemeToggle dark={dark} onToggle={toggleDark} />
          </div>
          {tab === "home" && (
            <div className="v2-hello">
              <button className="v2-tile" aria-label="الحساب" onClick={() => setMenu(!menu)}><Icon name="user" /></button>
              <div>
                <h1>مرحباً، <span data-raw>{store.name}</span></h1>
                <p>لوحة تحكم متجرك</p>
              </div>
            </div>
          )}
          {tab === "orders" && (
            <form className="v2-search" onSubmit={(e) => { e.preventDefault(); go("orders", { search: e.target.q.value.trim() }); }}>
              <input name="q" placeholder="البحث عن طلبية (هاتف أو اسم)" />
              <button aria-label="بحث"><Icon name="search" /></button>
            </form>
          )}
          {menu && tab === "home" && (
            <div className="v2-card v2-menu">
              <p className="truncate text-sm text-slate-600" dir="ltr">{user.email}</p>
              {isAdmin(user) && <Link href="/admin" className="btn2 block">المدير العام</Link>}
              <button className="btn2 w-full text-red-600" onClick={() => { clearCache(); signOut(auth); }}>خروج</button>
            </div>
          )}
        </header>
      ) : (
      <header className="glass sticky top-0 z-20 mx-2 flex flex-wrap items-center gap-2 rounded-b-3xl p-3">
        <button className="bubble" aria-label="القائمة" onClick={() => setOpen(true)}><Icon name="menu" /></button>
        <form className="order-last flex w-full overflow-hidden rounded-full border border-white/70 bg-white/60 md:order-none md:w-80"
          onSubmit={(e) => { e.preventDefault(); go("orders", { search: e.target.q.value.trim() }); }}>
          <input name="q" className="min-w-0 flex-1 bg-transparent px-4 py-2 outline-none" placeholder="البحث عن طلبية (هاتف أو اسم)" />
          <button className="bg-brand-700 px-4 text-white" aria-label="بحث"><Icon name="search" className="h-5 w-5" /></button>
        </form>
        <button className="btn2 text-sm font-bold text-brand-700" onClick={() => go("orders")}>
          {count ?? "…"} طلبية جديدة
        </button>
        <div className="relative ms-auto">
          <button className="bubble" aria-label="الحساب" onClick={() => setMenu(!menu)}><Icon name="user" /></button>
          {menu && (
            <div className="glass absolute end-0 top-14 z-30 w-56 space-y-2 rounded-2xl p-3">
              <p className="truncate text-sm text-slate-600" dir="ltr">{user.email}</p>
              <button className="btn2 w-full" onClick={() => go("settings")}>الإعدادات</button>
              {isAdmin(user) && <Link href="/admin" className="btn2 block">المدير العام</Link>}
              <button className="btn2 w-full text-red-600" onClick={() => { clearCache(); signOut(auth); }}>خروج</button>
            </div>
          )}
        </div>
      </header>
      )}
      {store.active === false && (
        <p className="bg-red-100 p-3 text-center text-red-700">متجرك موقوف حالياً، تواصل مع إدارة المنصة.</p>
      )}
      <main className="mx-auto max-w-5xl p-4 pb-32">
        {suspects > 0 && (
          <button className="mb-3 w-full rounded-xl bg-red-100 p-3 font-bold text-red-700" onClick={() => go("orders")}>
            ⚠️ {suspects} طلبية مشبوهة / مكررة
          </button>
        )}
        {tab !== "settings" && tab !== "subscription" && !(v2 && tab === "design") && !(v2 && tab === "home") && <h1 className="mb-3 text-xl font-bold text-brand-900">{title}</h1>}
        <Current key={tab + search} uid={user.uid} user={user} store={store} setStore={setStore} go={go} search={search} preview={preview} setPreview={changePreview}
          sub={view.sub} dark={dark} toggleDark={toggleDark} />
        <p className="mt-6 text-center text-sm text-slate-500" hidden={v2 && tab === "design"}>© {new Date().getFullYear()} homez ezy life</p>
      </main>
      {v2 && tab === "design" ? null : v2 ? (
        <nav className="v2-tabs">
          {tabs.map(([id, label]) => (
            <button key={id} className={tab === (id === "house" ? "home" : id) ? "on" : ""} aria-current={tab === (id === "house" ? "home" : id) ? "page" : undefined} onClick={() => { go(id === "house" ? "home" : id); }}>
              <Icon name={id} /><span>{label}</span>
            </button>
          ))}
        </nav>
      ) : <NavBar tab={tab} go={go} />}
    </div>
  );
}
