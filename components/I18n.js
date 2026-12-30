"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getLang, translate } from "../lib/i18n";

const attrs = ["placeholder", "aria-label", "title"];

// يترجم واجهة التاجر على الشاشة. صفحات الزبائن (/s/ و /store) تبقى كما هي
export default function I18n() {
  const path = usePathname() || "";
  useEffect(() => {
    const lang = getLang();
    const shop = path === "/store" || path.startsWith("/s/") || location.pathname.startsWith("/s/");
    if (lang === "ar" || shop) return;
    const root = document.documentElement;
    root.lang = lang;
    root.dir = "ltr";
    const text = (node) => {
      if (node.parentElement?.closest("[data-raw],script,style,textarea")) return;
      const next = translate(node.data, lang);
      if (next !== node.data) node.data = next;
    };
    const element = (el) => attrs.forEach((a) => {
      const v = el.getAttribute(a);
      if (!v) return;
      const next = translate(v, lang);
      if (next !== v) el.setAttribute(a, next);
    });
    const walk = (node) => {
      if (node.nodeType === 3) return text(node);
      if (node.nodeType !== 1) return;
      element(node);
      node.childNodes.forEach(walk);
    };
    walk(document.body);
    const observer = new MutationObserver((list) => list.forEach((m) => {
      if (m.type === "characterData") text(m.target);
      else if (m.type === "attributes") element(m.target);
      else m.addedNodes.forEach(walk);
    }));
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attrs });
    const { confirm, alert } = window;
    window.confirm = (m) => confirm.call(window, translate(String(m), lang));
    window.alert = (m) => alert.call(window, translate(String(m), lang));
    return () => {
      observer.disconnect();
      window.confirm = confirm;
      window.alert = alert;
      root.lang = "ar";
      root.dir = "rtl";
    };
  }, [path]);
  return null;
}
