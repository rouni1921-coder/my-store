"use client";
import { useState } from "react";
import { readDrawer, saveDrawer } from "../lib/drawer";

export default function DrawerSettings() {
  const [prefs, setPrefs] = useState(readDrawer);
  const set = (side) => {
    const next = { ...readDrawer(), side };
    setPrefs(next);
    saveDrawer(next);
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">لتحريك الزر: اضغط عليه مطولاً ثم اسحبه.</p>
      <div className="space-y-2">
        <p className="font-bold">الجهة</p>
        <div className="flex gap-2">
          {[["right", "يمين"], ["left", "يسار"]].map(([v, label]) => (
            <button key={v} className={`btn2 flex-1 ${prefs.side === v ? "selected" : ""}`} aria-pressed={prefs.side === v} onClick={() => set(v)}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
