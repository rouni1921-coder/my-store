"use client";
import { useEffect, useState } from "react";
import { db, doc, getDoc, writeBatch } from "../lib/data";

const empty = { facebook: "", tiktok: "", snap: "", fbToken: "", ttToken: "", fbTest: "", ttTest: "", purchaseOn: "order" };

// البيكسل عام يقرؤه متصفح الزبون، ومفاتيح السيرفر في وثيقة خاصة بالتاجر
export default function Pixels({ uid }) {
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all(["config/pixels", "private/capi", "private/capiStatus"].map((p) => getDoc(doc(db, "stores", uid, ...p.split("/")))))
      .then(([pixels, keys, last]) => {
        const all = { ...pixels.data(), ...keys.data() };
        setForm(Object.fromEntries(Object.keys(empty).map((k) => [k, all[k] ?? empty[k]])));
        setStatus(last.data() || {});
      })
      .catch(() => setMessage("تعذر التحميل"));
  }, [uid]);

  if (!form) return <p>{message || "جارٍ التحميل..."}</p>;
  const change = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setMessage(""); };

  async function save(e) {
    e.preventDefault();
    const v = Object.fromEntries(Object.entries(form).map(([k, x]) => [k, x.trim()]));
    const wait = v.purchaseOn === "confirmed";
    const batch = writeBatch(db);
    batch.set(doc(db, "stores", uid, "config", "pixels"), {
      facebook: v.facebook, tiktok: v.tiktok, snap: v.snap,
      fbOnConfirm: wait && !!v.fbToken, ttOnConfirm: wait && !!v.ttToken,
    });
    batch.set(doc(db, "stores", uid, "private", "capi"), {
      fbToken: v.fbToken, ttToken: v.ttToken, fbTest: v.fbTest, ttTest: v.ttTest, purchaseOn: v.purchaseOn,
    });
    try {
      await batch.commit();
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }

  const input = (name, placeholder, more) => (
    <input className="input" name={name} dir="ltr" maxLength={500} placeholder={placeholder} value={form[name]} onChange={change} {...more} />
  );
  const last = (name) => status[name] && (
    <p className={"text-xs " + (status[name].ok ? "text-green-600" : "text-red-600")}>
      {status[name].ok ? "آخر إرسال من السيرفر نجح ✅" : "آخر إرسال فشل: " + status[name].error}
    </p>
  );
  return (
    <form onSubmit={save} className="space-y-3">
      <p className="font-bold">فيسبوك</p>
      {input("facebook", "Facebook Pixel ID", { inputMode: "numeric", pattern: "[0-9]{5,20}" })}
      {input("fbToken", "Conversions API Access Token", { type: "password", autoComplete: "off" })}
      {input("fbTest", "Test Event Code (للتجربة فقط)")}
      {last("facebook")}
      <p className="font-bold">تيك توك</p>
      {input("tiktok", "TikTok Pixel ID", { pattern: "[A-Za-z0-9]{10,40}" })}
      {input("ttToken", "Events API Access Token", { type: "password", autoComplete: "off" })}
      {input("ttTest", "Test Event Code (للتجربة فقط)")}
      {last("tiktok")}
      <p className="font-bold">سناب شات</p>
      {input("snap", "Snap Pixel ID", { pattern: "[A-Fa-f0-9-]{20,50}" })}
      <label className="block text-sm">متى يُحسب الشراء في فيسبوك وتيك توك؟
        <select className="input mt-1" name="purchaseOn" value={form.purchaseOn} onChange={change}>
          <option value="order">فور إرسال الطلبية</option>
          <option value="confirmed">بعد تأكيد الطلبية (يتطلب Access Token)</option>
        </select>
      </label>
      <p className="text-xs text-slate-500">بعد تجربة الأحداث امسح Test Event Code. سناب شات يحسب الشراء من المتصفح فقط.</p>
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}
