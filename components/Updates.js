"use client";
import { useEffect, useState } from "react";
import { FEATURES } from "../lib/features";
import { downloadUrl, installed, latest } from "../lib/appUpdate";
import { isAdmin } from "../lib/admin";

// فحص وتثبيت نسخة جديدة من تطبيق أندرويد
function AppUpdate() {
  const [current, setCurrent] = useState(null);
  const [found, setFound] = useState(null);
  const [state, setState] = useState("");
  const [percent, setPercent] = useState(0);
  const [native, setNative] = useState(false);

  useEffect(() => {
    setCurrent(installed());
    setNative(!!window.RouniNative?.update);
    window.appUpdate = (next, value) => { setState(next); setPercent(value); };
    return () => { delete window.appUpdate; };
  }, []);

  async function check() {
    setState("checking");
    try {
      const release = await latest(installed()?.flavor || "app");
      setFound(release);
      setState("checked");
    } catch {
      setState("offline");
    }
  }

  const newer = found && (!current || found.number > current.number);
  return (
    <div className="card space-y-3">
      <p className="font-bold">تطبيق أندرويد</p>
      <p className="text-sm text-slate-500">الإصدار المثبت: <bdi data-raw>{current ? current.number : "—"}</bdi></p>
      <button className="btn" disabled={state === "checking" || state === "downloading"} onClick={check}>
        {state === "checking" ? "جارٍ البحث..." : "بحث عن إصدار جديد"}
      </button>
      {state === "offline" && <p className="text-center text-red-600">تعذر البحث، تأكد من الاتصال وحاول لاحقاً.</p>}
      {found !== null && state !== "checking" && !newer && <p className="text-center font-bold">أنت على آخر إصدار ✅</p>}
      {newer && (
        <>
          <p className="text-center font-bold">يوجد إصدار جديد: <bdi data-raw>{found.number}</bdi></p>
          {native ? (
            <button className="btn" disabled={state === "downloading"} onClick={() => { setState("downloading"); setPercent(0); window.RouniNative.update(found.tag); }}>تحديث الآن</button>
          ) : (
            <a className="btn" href={downloadUrl(found)}>تحميل الإصدار الجديد</a>
          )}
        </>
      )}
      {state === "downloading" && <p className="text-center">جارٍ التحميل <bdi data-raw>{percent}%</bdi></p>}
      {state === "install" && <p className="text-center">اضغط "تحديث" أو "تثبيت" في نافذة الهاتف.</p>}
      {state === "error" && <p className="text-center text-red-600">لم يكتمل التحديث، حاول مرة أخرى.</p>}
      <p className="text-xs text-slate-500">أغلب التحسينات تصل تلقائياً بلا تثبيت. هذا الزر لتحديثات التطبيق نفسه فقط.</p>
    </div>
  );
}

export default function Updates({ user, preview, setPreview }) {
  const pending = isAdmin(user) ? FEATURES.filter((f) => !f.released) : [];
  return (
    <div className="space-y-3">
      <AppUpdate />
      {pending.map((f) => (
        <div key={f.id} className="card space-y-2">
          <p className="font-bold">{f.title}</p>
          <p className="text-sm text-slate-600">{f.note}</p>
          <p className="font-bold">معلّقة ⏳</p>
          <button className={`btn2 w-full ${preview[f.id] !== false ? "selected" : ""}`} aria-pressed={preview[f.id] !== false}
            onClick={() => setPreview({ ...preview, [f.id]: preview[f.id] === false })}>
            {preview[f.id] !== false ? "إيقاف التجربة" : "جرّبها في حسابي"}
          </button>
        </div>
      ))}
    </div>
  );
}
