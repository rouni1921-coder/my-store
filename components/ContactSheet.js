"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";

// قائمة صغيرة للبائع: اتصال أو واتساب
export default function ContactSheet({ order, store, close }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && close();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);
  const text = `السلام عليكم ${order.name}، معك متجر ${store.name} بخصوص طلبك: ${order.productName} × ${order.qty}، المجموع ${order.total} دج.`;
  return createPortal(
    <div className="oc-back" onClick={close}>
      <div className="oc-sheet" role="dialog" aria-label="التواصل مع الزبون" onClick={(e) => e.stopPropagation()}>
        <span className="oc-grip" />
        <span className="oc-avatar" data-raw>{order.name.slice(0, 1)}</span>
        <p className="oc-name" data-raw>{order.name}</p>
        <p className="oc-phone" dir="ltr">{order.phone}</p>
        <div className="oc-actions">
          <a href={"tel:" + order.phone} onClick={close}>
            <span style={{ background: "#4540d2" }}>
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>
            </span>
            اتصال
          </a>
          <a href={"https://wa.me/213" + String(order.phone).replace(/^0/, "") + "?text=" + encodeURIComponent(text)} target="_blank" onClick={close}>
            <span style={{ background: "#1fbd5a" }}>
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.300L3 21zM9 8.500c0 3.500 3 6.500 6.500 6.500l1-1.500-2-1-1 1c-1.200-.500-2.500-1.800-3-3l1-1-1-2L9 8.500z" /></svg>
            </span>
            واتساب
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}
