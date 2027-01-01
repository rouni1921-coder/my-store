"use client";
import { useEffect, useRef, useState } from "react";
import { drawerDefaults, readDrawer, saveDrawer } from "../lib/drawer";

const HOLD = 300;

// القائمة الجانبية وزرها: ضغطة أو سحب للداخل للفتح، وضغط مطول ثم سحب لتغيير مكانه
export default function Drawer({ open, setOpen, children }) {
  const [prefs, setPrefs] = useState(drawerDefaults);
  const [drag, setDrag] = useState(null);
  const press = useRef(null);
  const swipeStart = useRef(null);

  useEffect(() => {
    setPrefs(readDrawer());
    const update = (e) => setPrefs(e.detail);
    addEventListener("drawer", update);
    return () => { removeEventListener("drawer", update); clearTimeout(press.current?.timer); };
  }, []);

  const side = drag?.side || prefs.side;
  const y = drag?.y ?? prefs.y;
  const right = side === "right";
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
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) { clearTimeout(p.timer); p.moved = true; }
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
      } else if (!p.moved || (e.clientX - p.x) * (right ? -1 : 1) > 20) setOpen(true);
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
        <button className={`liquid ${side} ${drag ? "dragging" : ""}`} style={{ top: `clamp(40px, ${y}%, calc(100% - 110px))` }} aria-label="فتح القائمة" {...handle} />
      )}
      {open && <div className="fixed inset-0 z-40 bg-black/45" onClick={() => setOpen(false)} />}
      <aside className={`drawer ${side} ${open ? "open" : ""}`} inert={!open} {...close}>{children}</aside>
    </>
  );
}
