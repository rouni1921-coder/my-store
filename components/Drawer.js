"use client";
import { useEffect, useRef, useState } from "react";
import { drawerDefaults, readDrawer } from "../lib/drawer";

// قائمة زجاجية تنزلق من حافة الشاشة: بالضغط على المقبض أو سحبه
export default function Drawer({ open, setOpen, children }) {
  const [prefs, setPrefs] = useState(drawerDefaults);
  const start = useRef(null);

  useEffect(() => {
    setPrefs(readDrawer());
    const update = (e) => setPrefs(e.detail);
    addEventListener("drawer", update);
    return () => removeEventListener("drawer", update);
  }, []);

  const right = prefs.side === "right";
  const swipe = {
    onTouchStart: (e) => { start.current = e.touches[0].clientX; },
    onTouchEnd: (e) => {
      if (start.current === null) return;
      // موجب = السحب نحو داخل الشاشة
      const inward = (e.changedTouches[0].clientX - start.current) * (right ? -1 : 1);
      start.current = null;
      if (inward > 30) setOpen(true);
      if (inward < -60) setOpen(false);
    },
  };

  return (
    <>
      {!open && (
        <button className={`drawer-handle ${prefs.handle} ${prefs.side}`} aria-label="فتح القائمة" onClick={() => setOpen(true)} {...swipe}>
          <span />
        </button>
      )}
      {open && <div className="fixed inset-0 z-40 bg-black/30" onClick={() => setOpen(false)} />}
      <aside className={`drawer glass ${prefs.side} ${open ? "open" : ""}`} inert={!open} {...swipe}>
        {children}
      </aside>
    </>
  );
}
