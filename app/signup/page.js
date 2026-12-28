"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../../lib/firebase";

export default function Signup() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      router.push("/dashboard");
    } catch (err) {
      const messages = {
        "auth/email-already-in-use": "هذا البريد مسجل من قبل",
        "auth/invalid-email": "البريد غير صحيح",
        "auth/weak-password": "كلمة السر قصيرة (6 أحرف على الأقل)",
      };
      setError(messages[err.code] || "وقع خطأ: " + err.code);
      setBusy(false);
    }
  }

  const input = "w-full rounded-lg border border-slate-300 bg-white p-3";

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="mb-4 text-2xl font-bold">تسجيل تاجر جديد</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className={input} type="email" required placeholder="البريد الإلكتروني"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={input} type="password" required minLength={6} placeholder="كلمة السر"
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-red-600">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-emerald-600 p-3 font-bold text-white">
          {busy ? "انتظر..." : "إنشاء الحساب"}
        </button>
      </form>
      <Link href="/login" className="mt-4 block text-center text-emerald-700">عندي حساب</Link>
    </main>
  );
}
