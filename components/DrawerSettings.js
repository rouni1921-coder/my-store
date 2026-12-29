"use client";
import { useState } from "react";
import { readDrawer, saveDrawer } from "../lib/drawer";

export default function DrawerSettings() {
  const [prefs, setPrefs] = useState(readDrawer);
  const set = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveDrawer(next);
  };
  const group = (title, field, options) => (
    <div className="space-y-2">
      <p className="font-bold">{title}</p>
      <div className="flex gap-2">
        {options.map(([v, label]) => (
          <button key={v} className={`btn2 flex-1 ${prefs[field] === v ? "selected" : ""}`} aria-pressed={prefs[field] === v} onClick={() => set({ [field]: v })}>{label}</button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      {group("شكل المقبض", "handle", [["half", "نصف دائرة"], ["line", "خط عمودي"]])}
      {group("الجهة", "side", [["right", "يمين"], ["left", "يسار"]])}
    </div>
  );
}
