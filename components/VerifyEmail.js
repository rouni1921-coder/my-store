"use client";
import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import { verify } from "../lib/admin";

export default function VerifyEmail({ user }) {
  const [message, setMessage] = useState("");
  async function check() {
    await auth.currentUser.reload();
    if (!auth.currentUser.emailVerified) return setMessage("لم يتأكد بعد، افتح الرابط الذي في بريدك");
    await auth.currentUser.getIdToken(true);
    location.reload();
  }
  return (
    <main className="mx-auto max-w-md space-y-3 p-6 text-center">
      <h1 className="text-xl font-bold">أكد بريدك الإلكتروني</h1>
      <p dir="ltr">{user.email}</p>
      <p className="text-sm text-slate-600">لحماية متجرك وبيانات زبائنك، لا تفتح لوحة التحكم قبل تأكيد البريد (تفقد Spam).</p>
      <button className="btn" onClick={() => verify(user).then(() => setMessage("أرسلنا رابط التأكيد")).catch(() => setMessage("تعذر الإرسال، انتظر قليلاً"))}>أرسل رابط التأكيد</button>
      <button className="btn2 w-full" onClick={() => check().catch(() => setMessage("انقطع الاتصال"))}>أكدت، تابع</button>
      <button className="underline" onClick={() => signOut(auth)}>خروج</button>
      {message && <p>{message}</p>}
    </main>
  );
}
