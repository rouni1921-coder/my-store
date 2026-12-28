"use client";
import { useEffect, useState } from "react";
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, where } from "firebase/firestore";
import { db } from "../lib/firebase";

const statuses = { pending: "قيد المراجعة", approved: "مقبول", rejected: "مرفوض" };

export default function Subscription({ uid, store }) {
  const [info, setInfo] = useState(null);
  const [list, setList] = useState([]);
  const [plan, setPlan] = useState("");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [step, setStep] = useState(0);

  const load = () => getDocs(query(collection(db, "payments"), where("uid", "==", uid)))
    .then((s) => setList(s.docs.map((d) => ({ id: d.id, ...d.data() }))));

  useEffect(() => {
    getDoc(doc(db, "platform", "payment"))
      .then((s) => setInfo(s.data() || {}))
      .catch((e) => setMessage("تعذر التحميل: " + e.code));
    load().catch(() => {});
  }, [uid]);

  async function send(e) {
    e.preventDefault();
    try {
      await addDoc(collection(db, "payments"), { uid, store: store.name, plan, reference: reference.trim(), status: "pending", createdAt: serverTimestamp() });
      setReference("");
      setStep(0);
      setMessage("تم الإرسال، سنراجع الدفع ✅");
      load();
    } catch (err) {
      setMessage("تعذر الإرسال: " + err.code);
    }
  }

  if (!info) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  const plans = [["شهري", info.monthly, 1], ["3 أشهر", info.quarterly, 3], ["سنوي", info.yearly, 12]].filter((p) => p[1]);
  const chosen = plans.find((p) => p[0] === plan);
  const saving = (price, months) => (info.monthly ? Math.round(100 - (price * 100) / (info.monthly * months)) : 0);

  return (
    <div className="space-y-3">
      <div className="card">
        <p className="font-bold text-brand-700">اشتراكك</p>
        <p>{store.plan ? `${store.plan} حتى ${new Date(store.planUntil).toLocaleDateString("fr-DZ")}` : "الخطة المجانية"}</p>
      </div>

      <ol className="card flex justify-between text-center text-sm">
        {["اختيار الباقة", "الدفع", "التأكيد"].map((label, i) => (
          <li key={label} className={`flex-1 ${step === i ? "font-bold text-brand-700" : "text-slate-500"}`}>
            <span className={`mx-auto mb-2 block h-8 w-8 rounded-full border-2 ${step >= i ? "border-brand-700" : "border-slate-200"} ${step === i ? "bg-brand-700 ring-4 ring-inset ring-white" : ""}`} />
            {label}
          </li>
        ))}
      </ol>

      {plans.length === 0 && <p className="card">خطط الدفع لم تُحدد بعد.</p>}

      {plans.length > 0 && step === 0 && (
        <div className="card space-y-3">
          <p className="font-bold">الباقة</p>
          <div className="grid gap-3 md:grid-cols-3">
            {plans.map(([name, price, months]) => (
              <button key={name} onClick={() => { setPlan(name); setStep(1); }}
                className={`rounded-2xl border-2 p-4 text-center ${plan === name ? "border-brand-700 bg-violet-50" : "border-slate-200"}`}>
                <p className="font-bold">{name}</p>
                <p className="text-xl font-black text-brand-700">{price} دج</p>
                {months > 1 && saving(price, months) > 0 && <p className="text-sm text-green-700">توفير {saving(price, months)}%</p>}
              </button>
            ))}
          </div>
        </div>
      )}

      {chosen && step === 1 && (
        <div className="card space-y-3">
          <p className="font-bold">ادفع {chosen[1]} دج عبر BaridiMob أو CCP</p>
          <p>صاحب الحساب: {info.holder}</p>
          <p>CCP: <b dir="ltr">{info.ccp}</b></p>
          <p>RIP: <b dir="ltr">{info.rip}</b></p>
          <button className="btn" onClick={() => setStep(2)}>دفعت، التالي</button>
          <button className="btn2 w-full" onClick={() => setStep(0)}>رجوع</button>
        </div>
      )}

      {chosen && step === 2 && (
        <form onSubmit={send} className="card space-y-3">
          <p className="font-bold">تأكيد الدفع: {plan} - {chosen[1]} دج</p>
          <input className="input" required maxLength={60} placeholder="رقم عملية الدفع" value={reference} onChange={(e) => setReference(e.target.value)} />
          <button className="btn">إرسال إثبات الدفع</button>
          <button type="button" className="btn2 w-full" onClick={() => setStep(1)}>رجوع</button>
        </form>
      )}

      {message && <p className="text-center">{message}</p>}
      {list.map((p) => (
        <div key={p.id} className="card flex justify-between text-sm">
          <p>{p.plan} · {p.reference}</p><p className="font-bold">{statuses[p.status]}</p>
        </div>
      ))}
    </div>
  );
}
