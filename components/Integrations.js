"use client";
import { useEffect, useState } from "react";
import { auth } from "../lib/firebase";
import { useDoc } from "../lib/useDoc";
import { db, doc, mergeDoc } from "../lib/data";

const script = (key) => `function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  if (body.key !== "${key}") return ContentService.createTextOutput("denied");
  var row = body.row;
  SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(row);
  return ContentService.createTextOutput("ok");
}`;

async function call(action) {
  const res = await fetch("/api/telegram", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await auth.currentUser.getIdToken()) },
    body: JSON.stringify({ action }),
  });
  return res.json();
}

function Telegram() {
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");
  async function run(action) {
    setMessage("");
    try {
      const out = await call(action);
      if (out.error) return setMessage(out.error);
      setInfo((i) => ({ ...i, ...out }));
      if (action === "check" && !out.linked) setMessage("لم نجد ضغطة Start، افتح البوت واضغطها ثم تحقق");
    } catch {
      setMessage("انقطع الاتصال");
    }
  }
  useEffect(() => { run("status"); }, []);
  return (
    <div className="space-y-3">
      <p className="font-bold">تيليغرام: تنبيه الطلبيات المشبوهة</p>
      {info?.linked && <p className="text-green-700">مربوط ✅</p>}
      {info && !info.linked && (
        <>
          <a className="btn block" href={info.url} target="_blank" rel="noreferrer">1. افتح البوت واضغط Start</a>
          <button className="btn2 w-full" onClick={() => run("check")}>2. تحقق من الربط</button>
        </>
      )}
      {info?.linked && <button className="btn2 w-full text-red-600" onClick={() => run("unlink")}>إلغاء الربط</button>}
      {message && <p className="text-center text-sm text-amber-700">{message}</p>}
    </div>
  );
}

function Sheets({ uid }) {
  const { data, change, save, message } = useDoc(`stores/${uid}/private/sheets`, { url: "", key: "" });
  const [copied, setCopied] = useState(false);
  // مفتاح سري خاص بهذا المتجر، يُحفظ فوراً لأنه مكتوب داخل السكربت
  useEffect(() => {
    if (!data || data.key) return;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    mergeDoc(doc(db, "stores", uid, "private", "sheets"), { key }).then(() => change({ target: { name: "key", value: key } })).catch(() => {});
  }, [data?.key, !data]);
  if (!data) return <p>{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="space-y-3">
      <p className="font-bold">Google Sheets: كل طلبية جديدة تُضاف سطراً</p>
      <ol className="list-decimal space-y-1 ps-5 text-sm">
        <li>افتح جدولاً جديداً، ثم Extensions ثم Apps Script (فعّل "موقع سطح المكتب" في Chrome).</li>
        <li>امسح الموجود والصق الكود التالي واحفظ.</li>
        <li>Deploy ثم New deployment ثم Web app. اختر Execute as: Me و Who has access: Anyone.</li>
        <li>انسخ الرابط الذي ينتهي بـ exec والصقه هنا.</li>
      </ol>
      <pre dir="ltr" data-raw className="overflow-x-auto rounded-xl bg-slate-100 p-3 text-xs">{script(data.key)}</pre>
      <button type="button" disabled={!data.key} className="btn2 w-full" onClick={() => navigator.clipboard.writeText(script(data.key)).then(() => setCopied(true))}>{copied ? "تم النسخ ✅" : "نسخ الكود"}</button>
      <input className="input" name="url" type="url" dir="ltr" pattern="https://script\.google\.com/.+/exec" placeholder="https://script.google.com/macros/s/.../exec" value={data.url} onChange={change} />
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
    </form>
  );
}

export default function Integrations({ uid }) {
  return (
    <div className="space-y-6">
      <Telegram />
      <Sheets uid={uid} />
    </div>
  );
}
