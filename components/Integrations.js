"use client";
import { useEffect, useState } from "react";
import { auth } from "../lib/firebase";
import { useSynced } from "../lib/useSynced";
import { db, doc, getDoc, mergeDoc } from "../lib/data";

const script = (key) => `function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  if (body.key !== "${key}") return ContentService.createTextOutput("denied");
  var row = body.row;
  SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].appendRow(row);
  return ContentService.createTextOutput("ok");
}`;

async function call(body) {
  const res = await fetch("/api/telegram", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await auth.currentUser.getIdToken()) },
    body: JSON.stringify(body),
  });
  return res.json();
}

function Status({ uid, version }) {
  const [data, setData] = useState({});
  const load = () => getDoc(doc(db, "stores", uid, "private", "notifyStatus")).then((s) => setData(s.data() || {})).catch(() => {});
  useEffect(() => { load(); }, [uid, version]);
  return (
    <section className="int-card space-y-2">
      <p className="font-bold">حالة الربط (آخر محاولة فعلية)</p>
      {[["sheets", "Google Sheets"], ["telegram", "تيليغرام"]].map(([k, label]) => (
        <p key={k} className="text-sm">
          <b>{label}:</b>{" "}
          {data[k] ? <>{data[k].ok ? "✅ نجح" : "❌ فشل"} · <span>{data[k].what}</span> · <span dir="ltr" data-raw>{new Date(data[k].at).toLocaleString("fr-DZ")}</span></> : "لا توجد محاولة بعد"}
        </p>
      ))}
      <button type="button" className="btn2 w-full" onClick={load}>↻ تحديث الحالة</button>
    </section>
  );
}

const Switch = ({ on, set, label }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className="int-switch" onClick={() => set(!on)}><i /></button>
);

const Head = ({ title, on, set, ready }) => (
  <div className="flex items-center justify-between gap-3">
    <div>
      <p className="text-lg font-bold">{title}</p>
      <p className="text-sm text-slate-500">{!on ? "متوقف" : ready ? "مفعّل" : "أكمل الإعداد ليعمل"}</p>
    </div>
    <Switch on={on} set={set} label={title} />
  </div>
);

const Hour = ({ value, set, label }) => (
  <label className="block text-sm font-bold">{label}
    <select className="input mt-1" value={value} onChange={(e) => set(e.target.value)}>
      <option value="">بدون</option>
      {Array.from({ length: 24 }, (_, h) => <option key={h} value={String(h)}>{String(h).padStart(2, "0") + ":00"}</option>)}
    </select>
  </label>
);

const Check = ({ checked, set, children }) => (
  <label className="flex items-center gap-2 text-sm font-bold">
    <input type="checkbox" className="h-5 w-5" checked={checked} onChange={(e) => set(e.target.checked)} />{children}
  </label>
);

export default function Integrations({ uid }) {
  const bot = useSynced(`stores/${uid}/private/telegram`, { on: true, token: "", chat: "", orders: true, suspicious: true, report: "" });
  const sheet = useSynced(`stores/${uid}/private/sheets`, { on: true, url: "", key: "", report: "" });
  const [message, setMessage] = useState({});
  const [busy, setBusy] = useState("");
  const [show, setShow] = useState(false);
  const [version, setVersion] = useState(0);
  const t = bot.data, s = sheet.data;

  // مفتاح سري خاص بهذا المتجر، يُحفظ فوراً لأنه مكتوب داخل السكربت
  useEffect(() => {
    if (!s || s.key) return;
    const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    mergeDoc(doc(db, "stores", uid, "private", "sheets"), { key }).then(() => sheet.saved({ key })).catch(() => {});
  }, [s?.key, !s]);

  if (!t || !s) return <p>{bot.message || sheet.message || "جارٍ التحميل..."}</p>;
  const setBot = (patch) => bot.setData((d) => ({ ...d, ...patch }));
  const setSheet = (patch) => sheet.setData((d) => ({ ...d, ...patch }));

  async function run(name, body, done) {
    setBusy(name);
    setMessage({});
    try {
      const out = await call(body);
      setMessage({ [name]: out.error || (await done(out)) });
    } catch {
      setMessage({ [name]: "انقطع الاتصال" });
    }
    setBusy("");
    setVersion((v) => v + 1);
  }
  // بعد جلب المعرف نحفظ فوراً، حتى لا يضيع الرمز عند الخروج من التطبيق
  const find = () => run("bot", { action: "find", token: t.token.trim() }, async ({ chat }) => {
    const patch = { token: t.token.trim(), chat, on: true };
    await mergeDoc(doc(db, "stores", uid, "private", "telegram"), patch);
    bot.saved(patch);
    return "تم جلب المعرف وحفظه ✅";
  });
  const test = () => run("bot", { action: "test", token: t.token.trim(), chat: String(t.chat).trim() }, () => "وصلت الرسالة ✅ تفقد تيليغرام");
  const testSheet = () => run("sheet", { action: "sheet", url: s.url.trim(), key: s.key }, () => "الجدول يرد ✅");

  const dirty = bot.dirty || sheet.dirty;
  async function save() {
    setMessage({});
    setBusy("save");
    const ok = [await bot.save(), await sheet.save()].every(Boolean);
    setBusy("");
    if (!ok) setMessage({ save: "تعذر الحفظ، تأكد من الإنترنت وأعد المحاولة" });
  }

  return (
    <div className="space-y-4">
      <Status uid={uid} version={version} />

      <section className="int-card space-y-3">
        <Head title="Google Sheets" on={s.on} set={(on) => setSheet({ on })} ready={!!s.url} />
        <details>
          <summary className="cursor-pointer font-bold">الرابط والمفتاح السري والاختبار</summary>
          <div className="mt-3 space-y-3">
            <ol className="list-decimal space-y-1 ps-5 text-sm">
              <li>افتح جدولاً جديداً، ثم Extensions ثم Apps Script (فعّل "موقع سطح المكتب" في Chrome).</li>
              <li>امسح الموجود والصق الكود التالي واحفظ.</li>
              <li>Deploy ثم New deployment ثم Web app. اختر Execute as: Me و Who has access: Anyone.</li>
              <li>انسخ الرابط الذي ينتهي بـ exec والصقه هنا.</li>
            </ol>
            <button type="button" className="btn2 w-full" disabled={!s.key} onClick={() => navigator.clipboard.writeText(script(s.key)).then(() => setMessage({ sheet: "تم النسخ ✅" }))}>نسخ السكربت الجاهز</button>
            <input className="input" type="url" dir="ltr" maxLength={300} placeholder="https://script.google.com/macros/s/.../exec" value={s.url} onChange={(e) => setSheet({ url: e.target.value.trim() })} />
            <button type="button" className="btn2 w-full" disabled={!!busy} onClick={testSheet}>{busy === "sheet" ? "..." : "اختبار الاتصال"}</button>
            <Hour label="ملخص يومي في الجدول" value={s.report} set={(report) => setSheet({ report })} />
          </div>
        </details>
        {message.sheet && <p className="text-center text-sm text-amber-700">{message.sheet}</p>}
      </section>

      <section className="int-card space-y-3">
        <Head title="إشعارات تيليغرام" on={t.on} set={(on) => setBot({ on })} ready={!!(t.token && t.chat)} />
        <details>
          <summary className="cursor-pointer font-bold">رمز البوت ومعرف المحادثة والاختبار</summary>
          <div className="mt-3 space-y-3">
            <ol className="list-decimal space-y-1 ps-5 text-sm">
              <li>في تيليغرام افتح @BotFather وأرسل /newbot وانسخ الرمز.</li>
              <li>افتح بوتك الجديد واضغط Start وأرسل أي رسالة.</li>
              <li>الصق الرمز هنا واضغط "جلب المعرف تلقائياً"، ثم أرسل رسالة تجريبية.</li>
            </ol>
            <div className="flex gap-2">
              <input className="input" type={show ? "text" : "password"} dir="ltr" maxLength={80} autoComplete="off" placeholder="رمز البوت" value={t.token} onChange={(e) => setBot({ token: e.target.value.trim() })} />
              <button type="button" className="btn2 shrink-0" aria-label="إظهار الرمز" onClick={() => setShow(!show)}>👁</button>
            </div>
            <input className="input" dir="ltr" inputMode="numeric" maxLength={20} placeholder="معرف المحادثة" value={t.chat} onChange={(e) => setBot({ chat: e.target.value.trim() })} />
            <button type="button" className="btn2 w-full" disabled={!!busy} onClick={find}>{busy === "bot" ? "..." : "جلب المعرف تلقائياً"}</button>
            <button type="button" className="btn2 w-full" disabled={!!busy} onClick={test}>إرسال رسالة تجريبية</button>
            <Check checked={t.orders} set={(orders) => setBot({ orders })}>رسالة عند كل طلبية جديدة</Check>
            <Check checked={t.suspicious} set={(suspicious) => setBot({ suspicious })}>تنبيه الطلبيات المشبوهة</Check>
            <Hour label="التقرير اليومي" value={t.report} set={(report) => setBot({ report })} />
          </div>
        </details>
        {message.bot && <p className="text-center text-sm text-amber-700">{message.bot}</p>}
      </section>

      <div className={dirty ? "sticky bottom-24 z-10 space-y-2" : "space-y-2"}>
        {message.save && <p className="rounded-xl bg-amber-100 p-2 text-center text-sm text-amber-800">{message.save}</p>}
        {dirty && <p className="text-center text-sm font-bold text-amber-700">عندك تغييرات لم تُحفظ</p>}
        <button type="button" className={dirty ? "btn" : "btn2 w-full opacity-70"} disabled={!dirty || !!busy} onClick={save}>
          {busy === "save" ? "جارٍ الحفظ..." : dirty ? "حفظ التغييرات" : "كل الإعدادات محفوظة ✅"}
        </button>
      </div>
    </div>
  );
}
