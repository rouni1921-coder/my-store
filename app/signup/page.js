"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, sendEmailVerification } from "firebase/auth";
import { auth } from "../../lib/firebase";
import AuthShell, { PasswordInput, field, submitButton } from "../../components/AuthShell";
import { authError } from "../../lib/authErrors";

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
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(user).catch(() => {});
      router.push("/dashboard");
    } catch (err) {
      setError(authError(err));
      setBusy(false);
    }
  }

  return (
    <AuthShell footer={<p>لديك حساب؟ <Link href="/login" className="font-bold text-brand-700">تسجيل الدخول</Link></p>}>
      <form onSubmit={submit} className="space-y-2">
        <input className={field} type="email" required autoComplete="email" placeholder="البريد الإلكتروني"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-center text-sm text-red-600">{error}</p>}
        <button disabled={busy} className={submitButton + " mt-2"}>{busy ? "انتظر..." : "إنشاء حساب"}</button>
      </form>
    </AuthShell>
  );
}
