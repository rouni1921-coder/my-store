"use client";
import { useEffect, useState } from "react";
import { getLang, langs, setLang } from "../lib/i18n";

export default function LangSwitch() {
  const [lang, set] = useState("ar");
  useEffect(() => set(getLang()), []);
  return (
    <div className="flex gap-2" data-raw>
      {langs.map(([id, name]) => (
        <button key={id} type="button" aria-pressed={lang === id} onClick={() => id !== lang && setLang(id)} className={`lang ${lang === id ? "on" : ""}`}>{name}</button>
      ))}
    </div>
  );
}
