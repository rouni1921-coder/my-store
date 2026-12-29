"use client";
import { useState } from "react";
import { readDrawer, saveDrawer } from "../lib/drawer";

const colors = ["#7c3aed", "#2563eb", "#059669", "#db2777", "#ea580c", "#334155"];

export default function DrawerSettings() {
  const [prefs, setPrefs] = useState(readDrawer);
  const set = (patch) => {
    const next = { ...readDrawer(), ...patch };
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
      <p className="text-sm text-slate-500">لتحريك المقبض: اضغط عليه مطولاً ثم اسحبه.</p>
      {group("الشكل", "handle", [["half", "نصف دائرة"], ["line", "خط عمودي"]])}
      {group("الجهة", "side", [["right", "يمين"], ["left", "يسار"]])}
      {group("الحجم", "size", [["small", "صغير"], ["medium", "متوسط"], ["large", "كبير"]])}
      <div className="space-y-2">
        <p className="font-bold">اللون</p>
        <div className="flex gap-3">
          {colors.map((c) => (
            <button key={c} aria-label={"لون " + c} aria-pressed={prefs.color === c} onClick={() => set({ color: c })}
              className="h-10 w-10 rounded-full" style={{ background: c, outline: prefs.color === c ? "3px solid #2a1650" : "none", outlineOffset: 2 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
