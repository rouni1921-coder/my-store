"use client";
import { useEffect, useRef, useState } from "react";
import DrawerSettings from "./DrawerSettings";
import { drawerDefaults, readDrawer, saveDrawer } from "../lib/drawer";

const HOLD = 300;

// القائمة الجانبية وزرها: ضغطة أو سحب نحو وسط الشاشة للفتح، وسحب لأعلى أو أسفل (أو ضغط مطول) لتغيير مكانه
export default function Drawer({ open, setOpen, footer, children }) {
  const [prefs, setPrefs] = useState(drawerDefaults);
  const [drag, setDrag] = useState(null);
  const [options, setOptions] = useState(false);
  const press = useRef(null);
  const swipeStart = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    setPrefs(readDrawer());
    const update = (e) => setPrefs(e.detail);
    addEventListener("drawer", update);
    return () => { removeEventListener("drawer", update); clearTimeout(press.current?.timer); };
  }, []);

  // تطبيق أندرويد: نستثني مكان الزر من إيماءة الرجوع
  useEffect(() => {
    const native = window.RouniNative;
    if (!native) return;
    const report = () => {
      const box = button.current?.getBoundingClientRect();
      if (!box) return native.exclude(0, 0, 0, 0);
      const right = box.left > innerWidth / 2;
      native.exclude(right ? (innerWidth - 48) / innerWidth : 0, Math.max(0, box.top - 20) / innerHeight,
        right ? 1 : 48 / innerWidth, Math.min(innerHeight, box.bottom + 20) / innerHeight);
    };
    report();
    addEventListener("resize", report);
    return () => { removeEventListener("resize", report); native.exclude(0, 0, 0, 0); };
  }, [prefs, open]);

  const side = drag?.side || prefs.side;
  const y = drag?.y ?? prefs.y;
  const right = side === "right";
  const line = prefs.handle === "line";
  // الحدود: لا يخرج من أعلى الشاشة ولا ينزل تحت الشريط السفلي
  const place = (e) => ({
    side: e.clientX > innerWidth / 2 ? "right" : "left",
    y: (Math.min(innerHeight - 110, Math.max(40, e.clientY)) * 100) / innerHeight,
  });
  const cancel = () => { clearTimeout(press.current?.timer); press.current = null; setDrag(null); };

  const handle = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const p = { x: e.clientX, y: e.clientY, long: false, moved: false };
      p.timer = setTimeout(() => {
        p.long = true;
        setDrag({ side: prefs.side, y: prefs.y });
        navigator.vibrate?.(30);
      }, HOLD);
      press.current = p;
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p) return;
      if (p.long) { p.moved = true; return setDrag(place(e)); }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) <= 10) return;
      clearTimeout(p.timer);
      p.moved = true;
      // سحب عمودي: تحريك الزر مباشرة
      if (Math.abs(dy) > Math.abs(dx)) { p.long = true; return setDrag(place(e)); }
      // سحب نحو وسط الشاشة: فتح القائمة فوراً
      if (dx * (right ? -1 : 1) > 0) { press.current = null; setOpen(true); }
    },
    onPointerUp: (e) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      clearTimeout(p.timer);
      if (p.long) {
        setDrag(null);
        if (!p.moved) return;
        const next = { ...prefs, ...place(e) };
        setPrefs(next);
        saveDrawer(next);
      } else if (!p.moved) setOpen(true);
    },
    onPointerCancel: cancel,
    onContextMenu: (e) => e.preventDefault(),
    onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } },
  };
  const close = {
    onTouchStart: (e) => { swipeStart.current = e.touches[0].clientX; },
    onTouchEnd: (e) => {
      if (swipeStart.current !== null && (e.changedTouches[0].clientX - swipeStart.current) * (right ? 1 : -1) > 70) setOpen(false);
      swipeStart.current = null;
    },
  };

  return (
    <>
      {!open && (
        <button ref={button} className={`liquid ${side} ${line ? "line" : ""} ${drag ? "dragging" : ""}`} style={{ top: `clamp(40px, ${y}%, calc(100% - 110px))` }} aria-label="فتح القائمة" {...handle}>
          {!line && (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={right ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
            </svg>
          )}
        </button>
      )}
      {open && <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setOpen(false)} />}
      <aside className={`drawer ${side} ${open ? "open" : ""}`} inert={!open} {...close}>
        <span className="drawer-grip" aria-hidden="true" />
        <div className="drawer-scroll">{children}</div>
        {options && <div className="drawer-options"><DrawerSettings /></div>}
        <div className="drawer-foot">
          {footer}
          <button className="drawer-tune" aria-label="مكان وشكل زر القائمة" aria-expanded={options} onClick={() => setOptions(!options)}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />
            </svg>
          </button>
        </div>
      </aside>
    </>
  );
}
