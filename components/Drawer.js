"use client";
import { useEffect, useRef, useState } from "react";
import { drawerDefaults, readDrawer, saveDrawer } from "../lib/drawer";

// القائمة الجانبية ومقبضها: ضغطة أو سحب للفتح، ضغط مطول ثم سحب لتغيير مكانه
export default function Drawer({ open, setOpen, children, liquid }) {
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
  const place = (e) => ({
    side: e.clientX > innerWidth / 2 ? "right" : "left",
    y: Math.min(85, Math.max(10, (e.clientY * 100) / innerHeight)),
  });

  const handle = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const p = { x: e.clientX, y: e.clientY, long: false };
      p.timer = setTimeout(() => { p.long = true; setDrag({ side: prefs.side, y: prefs.y }); navigator.vibrate?.(30); }, 450);
      press.current = p;
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p) return;
      if (p.long) return setDrag(place(e));
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) { clearTimeout(p.timer); p.moved = true; }
    },
    onPointerUp: (e) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      clearTimeout(p.timer);
      if (p.long) {
        const next = { ...prefs, ...place(e) };
        setDrag(null);
        setPrefs(next);
        saveDrawer(next);
      } else if (!p.moved || (e.clientX - p.x) * (right ? -1 : 1) > 20) setOpen(true);
    },
    onPointerCancel: () => { clearTimeout(press.current?.timer); press.current = null; setDrag(null); },
    onContextMenu: (e) => e.preventDefault(),
    onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(true); } },
  };
  // الزر الزجاجي: سحب عمودي لتحريكه، ضغطة أو سحب قصير للداخل للفتح، وسحبه للنصف الآخر ينقله
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!liquid || open || drag || idle) return;
    const timer = setTimeout(() => setIdle(true), 2500);
    return () => clearTimeout(timer);
  }, [liquid, open, drag, idle, prefs]);

  const glass = {
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setIdle(false);
      press.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p) return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) p.moved = true;
      if (p.moved) setDrag(place(e));
    },
    onPointerUp: (e) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      setDrag(null);
      if (!p.moved) return setOpen(true);
      const next = place(e);
      const inward = (e.clientX - p.x) * (right ? -1 : 1);
      if (next.side === prefs.side && inward > 40 && inward > Math.abs(e.clientY - p.y)) return setOpen(true);
      const saved = { ...prefs, ...next };
      setPrefs(saved);
      saveDrawer(saved);
    },
    onPointerCancel: () => { press.current = null; setDrag(null); },
    onContextMenu: handle.onContextMenu,
    onKeyDown: handle.onKeyDown,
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
      {!open && liquid && (
        <button className={`liquid ${side} ${drag ? "dragging" : idle ? "idle" : ""}`} style={{ top: y + "%" }} aria-label="فتح القائمة" {...glass}>
          <span>{right ? "‹" : "›"}</span>
        </button>
      )}
      {!open && !liquid && (
        <button className={`drawer-handle ${prefs.handle} ${side} ${prefs.size} ${drag ? "dragging" : ""}`} style={{ top: y + "%", "--handle": prefs.color }} aria-label="فتح القائمة" {...handle}>
          <span>{prefs.handle === "half" ? (right ? "‹" : "›") : ""}</span>
        </button>
      )}
      {open && <div className="fixed inset-0 z-40 bg-black/45" onClick={() => setOpen(false)} />}
      <aside className={`drawer ${side} ${open ? "open" : ""}`} inert={!open} {...close}>{children}</aside>
    </>
  );
}
