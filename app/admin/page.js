"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { isAdmin, verify } from "../../lib/admin";
import AdminBilling from "../../components/AdminBilling";

export default function Admin() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [stores, setStores] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) return router.replace("/login");
    if (!isAdmin(u)) return router.replace("/dashboard");
    await u.reload();
    await u.getIdToken(true);
    setUser(u);
    if (!u.emailVerified) return;
    try {
      const snap = await getDocs(collection(db, "stores"));
      setStores(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e) {
      setMessage("تعذر التحميل: " + e.code);
    }
  }), [router]);

  async function toggle(s) {
    const active = s.active === false;
    if (!confirm((active ? "تفعيل " : "إيقاف ") + s.name + "؟")) return;
    try {
      await updateDoc(doc(db, "stores", s.id), { active });
      setStores((l) => l.map((x) => (x.id === s.id ? { ...x, active } : x)));
    } catch (e) {
      setMessage("تعذر التعديل: " + e.code);
    }
  }

  if (!user) return <p className="p-10 text-center">جارٍ التحميل...</p>;

  return (
    <main className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-2xl font-black">لوحة المدير العام</h1>
      <Link href="/dashboard" className="btn2 inline-block">رجوع</Link>
      {message && <p className="text-red-600">{message}</p>}
      {!user.emailVerified ? (
        <div className="card space-y-3">
          <p>لحماية لوحة المدير، أكّد بريدك أولاً ثم حدّث الصفحة.</p>
          <button className="btn" onClick={() => verify(user).then(() => setMessage("تم الإرسال، تفقد Spam")).catch(() => setMessage("تعذر الإرسال، حاول لاحقاً"))}>أرسل رابط التأكيد</button>
        </div>
      ) : (
        <>
        <AdminBilling />
        <h2 className="text-lg font-bold">المتاجر ({stores?.length ?? 0})</h2>
        {stores?.map((s) => (
          <div key={s.id} className="card flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-bold">{s.name}</p>
              <p className="truncate text-sm text-slate-500" dir="ltr">{s.slug} · {s.phone}</p>
            </div>
            <button onClick={() => toggle(s)} className={`btn2 shrink-0 ${s.active === false ? "text-violet-700" : "text-red-600"}`}>
              {s.active === false ? "تفعيل" : "إيقاف"}
            </button>
          </div>
        ))}
        </>
      )}
    </main>
  );
}
