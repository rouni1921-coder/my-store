"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { authError } from "../../lib/authErrors";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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
    } catch {
      setMessage("تعذر الإرسال، تأكد من البريد");
    }
  }

  const input = "w-full rounded-lg border border-slate-300 bg-white p-3";

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-bold">دخول التاجر</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className={input} type="email" required placeholder="البريد الإلكتروني"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" required placeholder="كلمة السر"
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {message && <p className="text-amber-700">{message}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-violet-600 p-3 font-bold text-white">
          {busy ? "انتظر..." : "دخول"}
        </button>
      </form>
      <button onClick={reset} className="mt-3 w-full text-slate-600">نسيت كلمة السر؟</button>
      <Link href="/signup" className="mt-3 block text-center text-violet-700">حساب جديد</Link>
    </main>
  );
}
