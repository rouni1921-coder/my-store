"use client";
import { useEffect, useState } from "react";
import { collection, doc, getDocs, query, where, writeBatch } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useDoc } from "../lib/useDoc";

const fields = [["holder", "اسم صاحب الحساب"], ["ccp", "رقم CCP"], ["rip", "RIP (BaridiMob)"], ["monthly", "سعر الاشتراك الشهري دج"], ["quarterly", "سعر اشتراك 3 أشهر دج"], ["yearly", "سعر الاشتراك السنوي دج"], ["telegram", "معرف تيليغرام للدعم (بدون @)"]];

export default function AdminBilling() {
  const { data, change, save, message } = useDoc("platform/payment", { holder: "", ccp: "", rip: "", monthly: "", quarterly: "", yearly: "", telegram: "" });
  const [pending, setPending] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getDocs(query(collection(db, "payments"), where("status", "==", "pending")))
      .then((s) => setPending(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((e) => setError("تعذر تحميل المدفوعات: " + e.code));
  }, []);

  async function decide(p, ok) {
    if (!confirm((ok ? "قبول " : "رفض ") + p.store + "؟")) return;
    const batch = writeBatch(db);
    batch.update(doc(db, "payments", p.id), { status: ok ? "approved" : "rejected" });
    if (ok) {
      const days = p.plan === "سنوي" ? 365 : p.plan === "3 أشهر" ? 90 : 30;
      batch.update(doc(db, "stores", p.uid), { plan: p.plan, planUntil: Date.now() + days * 86400000, active: true });
    }
    try {
      await batch.commit();
      setPending((l) => l.filter((x) => x.id !== p.id));
    } catch (e) {
      setError("تعذر الحفظ: " + e.code);
    }
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">مدفوعات تنتظر المراجعة ({pending.length})</h2>
      {error && <p className="text-red-600">{error}</p>}
      {pending.map((p) => (
        <div key={p.id} className="card space-y-2">
          <p><b>{p.store}</b> · {p.plan} · <span dir="ltr">{p.reference}</span></p>
          <p className="text-sm text-slate-500">تأكد من وصول المبلغ إلى حسابك قبل القبول.</p>
          <div className="flex gap-2">
            <button className="btn2 flex-1 text-violet-700" onClick={() => decide(p, true)}>قبول</button>
            <button className="btn2 flex-1 text-red-600" onClick={() => decide(p, false)}>رفض</button>
          </div>
        </div>
      ))}
      {data && (
        <details className="card">
          <summary className="cursor-pointer font-bold">بيانات الدفع والأسعار</summary>
          <form onSubmit={save} className="mt-3 space-y-3">
            {fields.map(([name, label]) => <input key={name} className="input" name={name} placeholder={label} value={data[name]} onChange={change} />)}
            {message && <p className="text-center">{message}</p>}
            <button className="btn">حفظ</button>
          </form>
        </details>
      )}
    </div>
  );
}
