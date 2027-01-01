"use client";
import { useSyncExternalStore } from "react";
import { COLORS, SHAPES, readIcon, saveIcon, watchIcon } from "../lib/settingsIcon";

export default function IconStyle() {
  const [shape, color] = useSyncExternalStore(watchIcon, readIcon, () => "sun|").split("|");
  return (
    <div className="space-y-3">
      <p className="font-bold">الشكل</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(SHAPES).map(([id, path]) => (
          <button type="button" key={id} aria-label={id} aria-pressed={shape === id} className={`btn2 ${shape === id ? "selected" : ""}`} onClick={() => saveIcon(id, color)}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
          </button>
        ))}
      </div>
      <p className="font-bold">اللون</p>
      <div className="flex flex-wrap gap-3">
        {COLORS.map((c) => (
          <button type="button" key={c} aria-label={c || "تلقائي"} aria-pressed={color === c} onClick={() => saveIcon(shape, c)}
            className={`h-10 w-10 rounded-full border border-slate-300 ${color === c ? "ring-4 ring-slate-400" : ""}`}
            style={{ background: c || "linear-gradient(135deg,#fff 50%,#0f172a 50%)" }} />
        ))}
      </div>
    </div>
  );
}
