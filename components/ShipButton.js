"use client";
import { useState } from "react";
import { deleteField, doc, getDoc, runTransaction, updateDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { loadCommunes } from "../lib/communes";

const companies = ["Yalidine", "ZR Express", "NOEST", "Ecotrack"];

export default function ShipButton({ uid, store, order, onChange }) {
  const [courier, setCourier] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ref = doc(db, "stores", uid, "orders", order.id);

  if (order.type === "digital" || order.status === "cancelled") return null;
  if (order.tracking)
    return <p className="rounded-lg bg-violet-50 p-2 text-sm">أُرسل إلى {order.courier} · <b dir="ltr">{order.tracking}</b></p>;

  async function unlock() {
    if (!confirm("تأكدت من حساب الشركة أن الطلبية غير موجودة؟")) return;
    await updateDoc(ref, { sending: deleteField() });
    onChange({ sending: null });
  }
  if (order.sending && !busy)
    return (
      <div className="rounded-lg bg-amber-100 p-2 text-sm">
        <p>{message || `إرسال سابق إلى ${order.sending} لم يتأكد. تفقد حسابك عند الشركة أولاً.`}</p>
        <button className="underline" onClick={unlock}>غير موجودة، أعد المحاولة</button>
      </div>
    );

  async function send() {
    setBusy(true);
    setMessage("");
    try {
      const keys = (await getDoc(doc(db, "stores", uid, "private", "couriers"))).data()?.[courier];
      if (!keys?.token) throw new Error("أدخل مفاتيح " + courier + " في صفحة الشركات");

      const data = await loadCommunes();
      const found = data.c[order.wilaya]?.find((c) => c[0] === order.commune);
      let communeFr = found?.[1];
      let code58 = found?.[2];
      if (!found) {
        communeFr = prompt("اكتب البلدية بالفرنسية (" + order.commune + ")");
        code58 = data.c[order.wilaya]?.[0]?.[2];
        if (!communeFr) return setBusy(false);
      }
      let desk = "";
      if (order.type === "desk" && (courier === "Yalidine" || courier === "NOEST")) {
        desk = prompt("رمز مكتب " + courier + " (تجده في حسابك عند الشركة)")?.trim();
        if (!desk) return setBusy(false);
      }
      const fromCode = data.c[store.wilaya]?.[0]?.[2];

      // حجز الطلبية قبل الإرسال حتى لا تُرسل مرتين
      await runTransaction(db, async (t) => {
        const fresh = (await t.get(ref)).data();
        if (fresh.sending || fresh.tracking) throw new Error("هذه الطلبية أُرسلت أو قيد الإرسال، حدّث القائمة");
        t.update(ref, { sending: courier });
      });
      onChange({ sending: courier });

      let result;
      try {
        const res = await fetch("/api/ship", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await auth.currentUser.getIdToken()) },
          body: JSON.stringify({
            courier, keys, desk,
            order: {
              reference: order.id, name: order.name, phone: order.phone, total: order.total,
              product: order.productName + " x" + order.qty + (order.bumpName ? " + " + order.bumpName : ""), stopDesk: order.type === "desk",
              wilaya: code58, wilayaName: data.fr[code58], fromWilayaName: data.fr[fromCode], commune: communeFr,
            },
          }),
        });
        result = await res.json();
      } catch {
        result = { uncertain: true, error: "انقطع الاتصال. تفقد حسابك عند الشركة قبل إعادة الإرسال." };
      }

      if (result.tracking) {
        const patch = { tracking: result.tracking, courier, status: "shipping" };
        await updateDoc(ref, { ...patch, sending: deleteField() });
        onChange({ ...patch, sending: null });
      } else {
        setMessage(result.error);
        if (!result.uncertain) {
          await updateDoc(ref, { sending: deleteField() });
          onChange({ sending: null });
        }
      }
    } catch (e) {
      setMessage(e.code === "permission-denied" ? "انشر قواعد Firebase الجديدة أولاً" : e.message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <select className="input" value={courier} onChange={(e) => setCourier(e.target.value)}>
          <option value="">شركة التوصيل</option>
          {companies.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn2 shrink-0" disabled={!courier || busy} onClick={send}>{busy ? "..." : "إرسال"}</button>
      </div>
      {message && <p className="text-sm text-red-600">{message}</p>}
    </div>
  );
}
