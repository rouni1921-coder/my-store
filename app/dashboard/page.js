"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { isAdmin } from "../../lib/admin";
import StoreSetup from "../../components/StoreSetup";
import Overview from "../../components/Overview";
import Products from "../../components/Products";
import Orders from "../../components/Orders";
import Delivery from "../../components/Delivery";
import Couriers from "../../components/Couriers";
import QuickBar from "../../components/QuickBar";

const tabs = [
  ["home", "🏠", "الرئيسية", Overview],
  ["orders", "🧾", "الطلبات", Orders],
  ["products", "📦", "المنتجات", Products],
  ["delivery", "🚚", "التوصيل", Delivery],
  ["couriers", "🔑", "الشركات", Couriers],
];

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("home");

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

  if (loading) return <p className="p-10 text-center">جاري التحميل...</p>;
  if (error) return <p className="p-10 text-center text-red-600">{error}</p>;
  if (!store?.slug) return <StoreSetup user={user} store={store} onDone={setStore} />;

  const Current = tabs.find((t) => t[0] === tab)[3];
  const item = (id, icon, label) => (
    <button key={id} onClick={() => setTab(id)}
      className={`flex flex-1 flex-col items-center rounded-xl p-2 text-xs md:flex-none md:flex-row md:gap-3 md:p-3 md:text-base ${tab === id ? "bg-emerald-50 font-bold text-emerald-700" : "text-slate-600"}`}>
      <span className="text-xl">{icon}</span>{label}
    </button>
  );

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden w-60 shrink-0 border-l border-slate-200 bg-white p-4 md:block">
        <p className="mb-4 text-xl font-black text-emerald-700">متجري</p>
        <nav className="flex flex-col gap-1">{tabs.map(([id, i, l]) => item(id, i, l))}</nav>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white p-4">
          <h1 className="truncate font-bold">{store.name}</h1>
          <div className="flex shrink-0 gap-2 text-sm">
            {isAdmin(user) && <Link href="/admin" className="btn2">المدير</Link>}
            <button className="btn2 text-red-600" onClick={() => signOut(auth)}>خروج</button>
          </div>
        </header>
        {store.active === false && (
          <p className="bg-red-100 p-3 text-center text-red-700">متجرك موقوف حالياً، تواصل مع إدارة المنصة.</p>
        )}
        <QuickBar slug={store.slug} go={setTab} />
        <main className="mx-auto max-w-3xl p-4 pb-28">
          <Current uid={user.uid} user={user} store={store} />
        </main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 flex border-t border-slate-200 bg-white p-1 md:hidden">
        {tabs.map(([id, i, l]) => item(id, i, l))}
      </nav>
    </div>
  );
}
