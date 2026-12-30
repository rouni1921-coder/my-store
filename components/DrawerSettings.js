"use client";
import { useState } from "react";
import { barColors, readDrawer, saveDrawer } from "../lib/drawer";

const colors = ["#0b6b63", "#7c3aed", "#2563eb", "#db2777", "#ea580c", "#334155"];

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
              className="h-10 w-10 rounded-full" style={{ background: c, outline: prefs.color === c ? "3px solid #142326" : "none", outlineOffset: 2 }} />
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-bold">لون الشريط العائم</p>
        <div className="flex flex-wrap gap-3">
          {barColors.map(([c, glow]) => (
            <button key={c} aria-label={"لون " + c} aria-pressed={prefs.barColor === c} onClick={() => set({ barColor: c })}
              className="h-10 w-10 rounded-full" style={{ background: c, boxShadow: prefs.barColor === c ? "0 0 0 3px #fff, 0 0 14px 5px " + glow : "none" }} />
          ))}
        </div>
      </div>
      <button className="btn2 w-full" onClick={() => set({ barPos: null })}>إرجاع الشريط إلى مكانه</button>
    </div>
  );
}
