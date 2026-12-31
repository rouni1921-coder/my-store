"use client";
import { useEffect, useState } from "react";
import { db, deleteField, doc, updateDoc } from "../lib/data";
import { couriers, isLinked } from "../lib/couriers.mjs";
import { loadCouriers, shipOrder, trackOrder } from "../lib/shipOrder";

export default function ShipButton({ uid, store, order, keys, note, onChange }) {
  const [courier, setCourier] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const companies = Object.keys(couriers).filter((c) => isLinked(keys, c));
  const fallback = keys?._auto?.courier;

  useEffect(() => { if (fallback && companies.includes(fallback)) setCourier(fallback); }, [fallback]);
  const ref = doc(db, "stores", uid, "orders", order.id);

  const [info, setInfo] = useState(null);
  async function follow() {
    setBusy(true);
    setMessage("");
    try {
      const out = await trackOrder(order.id);
      if (out.error) setMessage(out.error);
      else {
        setInfo(out);
        onChange({ status: out.status, courierPlace: out.place, courierLabel: out.label });
      }
    } catch {
      setMessage("انقطع الاتصال");
    }
    setBusy(false);
  }
  if (order.type === "digital" || (order.status === "cancelled" && !order.tracking)) return null;
  if (order.tracking)
    return (
      <div className="rounded-lg bg-violet-50 p-2 text-sm">
        <p>أُرسل إلى {order.courier} · <b dir="ltr">{order.tracking}</b></p>
        {(info?.label || order.courierLabel) && <p>📦 <span dir="auto">{info?.label || order.courierLabel}</span>{info?.place || order.courierPlace ? ` · ${info?.place || order.courierPlace}` : ""}</p>}
        <button className="btn2 w-full" disabled={busy} onClick={follow}>{busy ? "..." : "تتبع الطرد"}</button>
        {info && (
          <ul className="mt-1 space-y-1">
            {info.events.length === 0 && <li>لا توجد معلومات بعد.</li>}
            {[...info.events].reverse().map((e, i) => <li key={i} dir="auto">{e.at} · {e.label}{e.place ? " · " + e.place : ""}</li>)}
          </ul>
        )}
        {(message || note) && <p className="text-amber-700">{message || note}</p>}
      </div>
    );

  if (order.status === "delivered" || order.status === "returned") return null;

  async function unlock() {
    if (!confirm("تأكدت من حساب الشركة أن الطلبية غير موجودة؟")) return;
    await updateDoc(ref, { sending: deleteField() });
    onChange({ sending: null });
  }
  if (order.sending && !busy)
    return (
      <div className="rounded-lg bg-amber-100 p-2 text-sm">
        <p>{message || note || `إرسال سابق إلى ${order.sending} لم يتأكد. تفقد حسابك عند الشركة أولاً.`}</p>
        <button className="underline" onClick={unlock}>غير موجودة، أعد المحاولة</button>
      </div>
    );

  async function send() {
    setBusy(true);
    setMessage("");
    try {
      const { patch, message } = await shipOrder({ uid, store, order, courier, keys });
      if (patch) onChange(patch);
      if (message) setMessage(message);
    } catch (e) {
      setMessage(e.message);
    }
    setBusy(false);
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <select className="input" value={courier} onChange={(e) => setCourier(e.target.value)}>
          <option value="">{companies.length ? "شركة التوصيل" : "اربط شركة أولاً"}</option>
          {companies.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button className="btn2 shrink-0" disabled={!courier || busy} onClick={send}>{busy ? "..." : "إرسال"}</button>
      </div>
      {(message || note) && <p className="text-sm text-red-600">{message || note}</p>}
    </div>
  );
}
