"use client";
import { useEffect, useState } from "react";
import { readDrawer, saveDrawer } from "../lib/drawer";

export default function DrawerSettings() {
  const [prefs, setPrefs] = useState(readDrawer);
  useEffect(() => {
    const update = (e) => setPrefs(e.detail);
    addEventListener("drawer", update);
    return () => removeEventListener("drawer", update);
  }, []);
  const group = (title, field, options) => (
    <div className="space-y-2">
      <p className="font-bold">{title}</p>
      <div className="flex gap-2">
        {options.map(([v, label]) => (
          <button key={v} className={`btn2 flex-1 ${prefs[field] === v ? "selected" : ""}`} aria-pressed={prefs[field] === v}
            onClick={() => saveDrawer({ ...readDrawer(), [field]: v })}>{label}</button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">لتحريك الزر: اضغط عليه مطولاً ثم اسحبه.</p>
      {group("الجهة", "side", [["right", "يمين"], ["left", "يسار"]])}
      {group("الشكل", "handle", [["half", "نصف دائرة"], ["line", "خط صغير"]])}
    </div>
  );
}
