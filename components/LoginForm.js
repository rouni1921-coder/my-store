"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import { doc, getDoc } from "../lib/data";
import AuthShell, { PasswordInput, field, submitButton } from "./AuthShell";
import { authError } from "../lib/authErrors";

export default function LoginForm({ extra }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const [telegram, setTelegram] = useState("");

  // المسجل دخوله يذهب مباشرة إلى لوحة التحكم
  useEffect(() => onAuthStateChanged(auth, (u) => u && router.replace("/dashboard")), [router]);

  useEffect(() => {
    getDoc(doc(db, "platform", "payment")).then((s) => {
      const name = (s.data()?.telegram || "").trim().replace(/^@/, "");
      if (/^[A-Za-z0-9_]{5,32}$/.test(name)) setTelegram(name);
    }).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.push("/dashboard");
    } catch (err) {
      setMessage(authError(err));
      setBusy(false);
    }
  }

  async function reset() {
    if (!email) return setMessage("اكتب بريدك أولاً");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setMessage("إذا كان البريد مسجلاً، ستصلك رسالة (تفقد Spam)");
    } catch (err) {
      setMessage(authError(err));
    }
  }

  return (
    <AuthShell extra={extra} footer={<p>ليس لديك حساب؟ <Link href="/signup" className="font-bold text-brand-700">إنشاء حساب جديد</Link></p>}>
      <form onSubmit={submit} className="space-y-2">
        <input className={field} type="email" required autoComplete="email" placeholder="البريد الإلكتروني"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button disabled={busy} className={submitButton + " mt-2"}>{busy ? "انتظر..." : "تسجيل الدخول"}</button>
      </form>
      {message && <p className="mt-4 text-center text-sm text-amber-700">{message}</p>}
      <button className="mt-5 w-full text-sm font-semibold text-brand-900" onClick={() => setHelp(!help)}>هل نسيت كلمة السر؟</button>
      {help && (
        <div className="mt-3 space-y-2 text-sm">
          <button className="btn2 w-full" onClick={reset}>أرسل رابط الاستعادة إلى بريدي</button>
          {telegram && <a className="btn2 block" href={"https://t.me/" + telegram} target="_blank" rel="noreferrer">تواصل معنا عبر تيليغرام</a>}
        </div>
      )}
    </AuthShell>
  );
}
