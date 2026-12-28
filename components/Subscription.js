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
      setMessage("تم الإرسال، سنراجع الدفع ✅");
      load();
    } catch (err) {
      setMessage("تعذر الإرسال: " + err.code);
    }
  }

  if (!info) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  const plans = [["شهري", info.monthly], ["سنوي", info.yearly]].filter((p) => p[1]);

  return (
    <div className="space-y-3">
      <div className="card">
        <p className="font-bold">اشتراكك</p>
        <p>{store.plan ? `${store.plan} حتى ${new Date(store.planUntil).toLocaleDateString("fr-DZ")}` : "الخطة المجانية"}</p>
      </div>
      {plans.length === 0 ? (
        <p className="card">خطط الدفع لم تُحدد بعد.</p>
      ) : (
        <form onSubmit={send} className="card space-y-3">
          <p className="font-bold">الدفع عبر BaridiMob أو CCP</p>
          <p>صاحب الحساب: {info.holder}</p>
          <p>CCP: <b dir="ltr">{info.ccp}</b></p>
          <p>RIP: <b dir="ltr">{info.rip}</b></p>
          <select className="input" required value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="">اختر الخطة</option>
            {plans.map(([name, price]) => <option key={name} value={name}>{name} - {price} دج</option>)}
          </select>
          <input className="input" required maxLength={60} placeholder="رقم عملية الدفع" value={reference} onChange={(e) => setReference(e.target.value)} />
          <button className="btn">إرسال إثبات الدفع</button>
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
