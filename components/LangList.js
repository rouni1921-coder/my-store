"use client";
import { useEffect, useState } from "react";
import { getLang, langs, setLang } from "../lib/i18n";

const other = { ar: "Arabic", en: "الإنجليزية", fr: "الفرنسية" };

// قائمة اللغات مثل إعدادات الهاتف
export default function LangList() {
  const [lang, set] = useState("ar");
  useEffect(() => set(getLang()), []);
  return (
    <div className="lang-list" role="radiogroup" data-raw>
      {langs.map(([id, name]) => (
        <button key={id} type="button" role="radio" aria-checked={lang === id} onClick={() => id !== lang && setLang(id)}>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold">{name}</span>
            <span className="block text-xs opacity-60">{other[id]}</span>
          </span>
          <span className="lang-check">{lang === id ? "✓" : ""}</span>
        </button>
      ))}
    </div>
  );
}
