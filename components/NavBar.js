"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { barColors, drawerDefaults, readDrawer, saveDrawer } from "../lib/drawer";

const items = [["home", "الرئيسية"], ["orders", "الطلبات"], ["products", "المنتجات"], ["reports", "التقارير"]];

// شريط عائم: ضغطة للتنقل، وضغط مطول ثم سحب لتغيير مكانه
export default function NavBar({ tab, go }) {
  const [prefs, setPrefs] = useState(drawerDefaults);
  const [drag, setDrag] = useState(null);
  const bar = useRef(null);
  const press = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    setPrefs(readDrawer());
    const update = (e) => setPrefs(e.detail);
    addEventListener("drawer", update);
    return () => { removeEventListener("drawer", update); press.current?.end(); };
  }, []);

  function down(e) {
    press.current?.end();
    moved.current = false;
    const box = bar.current.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    const offset = { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 };
    let long = false, last = null;
    const place = (ev) => {
      const half = { x: box.width / 2 + 8, y: box.height / 2 + 8 };
      const x = Math.min(innerWidth - half.x, Math.max(half.x, ev.clientX - offset.x));
      const y = Math.min(innerHeight - half.y, Math.max(half.y, ev.clientY - offset.y));
      return { x: (x * 100) / innerWidth, y: (y * 100) / innerHeight };
    };
    const move = (ev) => {
      if (long) { last = place(ev); setDrag(last); }
      else if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 12) end();
    };
    const up = () => {
      if (long && last) {
        const next = { ...readDrawer(), barPos: last };
        setPrefs(next);
        saveDrawer(next);
      }
      end();
    };
    const timer = setTimeout(() => { long = true; moved.current = true; setDrag(prefs.barPos || place(e)); navigator.vibrate?.(30); }, 450);
    function end() {
      clearTimeout(timer);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", end);
      setDrag(null);
    }
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", end);
    press.current = { end };
  }

  const pos = drag || prefs.barPos;
  const color = barColors.find((c) => c[0] === prefs.barColor) || barColors[0];
  return (
    <nav ref={bar} className={`navbar ${drag ? "dragging" : ""} ${pos ? "placed" : ""}`} onPointerDown={down} onContextMenu={(e) => e.preventDefault()}
      style={{ "--bar": color[0], "--glow": color[1], ...(pos && { left: pos.x + "%", top: pos.y + "%" }) }}>
      {items.map(([id, label]) => (
        <button key={id} className={tab === id ? "on" : ""} aria-label={label} aria-current={tab === id ? "page" : undefined}
          onClick={() => !moved.current && go(id)}>
          <Icon name={id} className="h-6 w-6 shrink-0" />
          {tab === id && <span>{label}</span>}
        </button>
      ))}
    </nav>
  );
}
