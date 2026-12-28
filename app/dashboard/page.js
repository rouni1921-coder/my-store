"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { wilayas } from "../../lib/wilayas";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", wilaya: "" });

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (!u) return router.replace("/login");
      setUser(u);
      try {
        const snap = await getDoc(doc(db, "stores", u.uid));
        if (snap.exists()) setStore(snap.data());
      } catch (err) {
        setError("تعذر قراءة المتجر: " + err.code);
      }
      setLoading(false);
    });
  }, [router]);

  async function createStore(e) {
    e.preventDefault();
    setError("");
    const data = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      wilaya: Number(form.wilaya),
    };
    try {
      await setDoc(doc(db, "stores", user.uid), { ...data, createdAt: serverTimestamp() });
      setStore(data);
    } catch (err) {
      setError("تعذر الحفظ: " + err.code);
    }
  }

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const input = "w-full rounded-lg border border-slate-300 bg-white p-3";

  if (loading) return <p className="p-6 text-center">جاري التحميل...</p>;

  return (
    <main className="mx-auto max-w-md p-6">
      {error && <p className="mb-3 text-red-600">{error}</p>}

      {!store ? (
        <form onSubmit={createStore} className="space-y-3">
          <h1 className="text-2xl font-bold">أنشئ متجرك</h1>
          <input className={input} name="name" required maxLength={60} placeholder="اسم المتجر"
            value={form.name} onChange={change} />
          <input className={input} name="phone" type="tel" required pattern="0[5-7][0-9]{8}"
            placeholder="رقم الهاتف (05، 06، 07)" value={form.phone} onChange={change} />
          <select className={input} name="wilaya" required value={form.wilaya} onChange={change}>
            <option value="">اختر الولاية</option>
            {wilayas.map((w) => (
              <option key={w.code} value={w.code}>{w.code} - {w.name}</option>
            ))}
          </select>
          <button className="w-full rounded-lg bg-emerald-600 p-3 font-bold text-white">حفظ</button>
        </form>
      ) : (
        <div>
          <h1 className="text-2xl font-bold">{store.name}</h1>
          <p className="mt-1 text-slate-600">
            {wilayas[store.wilaya - 1]?.name} · {store.phone}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-white p-4 shadow">المنتجات<br />قريباً</div>
            <div className="rounded-xl bg-white p-4 shadow">الطلبيات<br />قريباً</div>
          </div>
        </div>
      )}

      <button onClick={() => signOut(auth)} className="mt-6 w-full text-red-600">
        تسجيل الخروج
      </button>
    </main>
  );
}
