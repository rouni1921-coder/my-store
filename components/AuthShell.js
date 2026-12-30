"use client";
import { useState } from "react";
import LangSwitch from "./LangSwitch";

export const field = "w-full rounded-full border border-slate-200 bg-slate-50 px-5 py-3 text-sm outline-none focus:border-brand-700";
export const submitButton = "w-full rounded-full bg-brand-700 p-3 font-bold text-white disabled:opacity-50";

export function PasswordInput({ value, onChange, minLength, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input className={field + " pl-12"} type={show ? "text" : "password"} required minLength={minLength}
        autoComplete={autoComplete} placeholder="كلمة السر" value={value} onChange={onChange} />
      <button type="button" className="absolute inset-y-0 left-0 px-3 text-slate-500" onClick={() => setShow(!show)}
        aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}>
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
          {show && <path d="M4 20L20 4" />}
        </svg>
      </button>
    </div>
  );
}

export default function AuthShell({ children, footer, extra }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-4" style={{ background: "#e9f1ef" }}>
      <div className="w-full max-w-sm"><LangSwitch /></div>
      <div className="w-full max-w-sm rounded-[28px] bg-white shadow-sm px-8 py-10">
        <img src="/icon-192.png" alt="" className="mx-auto h-24 w-24 rounded-3xl" />
        <p className="mt-3 mb-8 text-center text-3xl font-black italic text-brand-900" dir="ltr">homez ezy life</p>
        {children}
      </div>
      <div className="w-full max-w-sm rounded-[28px] bg-white shadow-sm p-5 text-center text-sm">{footer}</div>
      {extra}
    </main>
  );
}
