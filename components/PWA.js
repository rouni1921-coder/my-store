"use client";
import { useEffect, useState } from "react";
import { VERSION } from "../lib/version";

export default function PWA() {
  const [update, setUpdate] = useState(false);
  const [install, setInstall] = useState(null);

  useEffect(() => {
    // صفحات الزبائن بلا رسائل تحديث أو تثبيت
    if (location.pathname === "/store" || location.pathname.startsWith("/s/")) return;
    let checked = 0;
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    const onInstall = (e) => { e.preventDefault(); window.installEvent = e; setInstall(e); };
    async function check() {
      if (VERSION === "dev" || document.hidden || Date.now() - checked < 30 * 60 * 1000) return;
      checked = Date.now();
      try {
        const res = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" });
        const { v } = await res.json();
        if (v !== VERSION) setUpdate(true);
      } catch {}
    }
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("beforeinstallprompt", onInstall);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, []);

  if (!update && !install) return null;
  return (
    <div className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-2xl bg-slate-900 p-3 text-white shadow-xl">
      {update ? (
        <div className="flex items-center gap-3">
          <p className="flex-1">يوجد تحديث جديد لـ homez ezy life</p>
          <button className="btn w-auto shrink-0" onClick={() => location.reload()}>تحديث الآن</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button className="btn" onClick={async () => { await install.prompt(); setInstall(null); }}>ثبّت التطبيق</button>
          <button className="px-3" onClick={() => setInstall(null)}>لاحقاً</button>
        </div>
      )}
    </div>
  );
}
