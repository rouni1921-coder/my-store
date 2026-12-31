"use client";
import { useEffect, useState } from "react";
import { db, doc, getDoc, mergeDoc } from "../lib/data";

// مباشرة إلى Cloudflare: سيرفرات الشركات لا تحتاج الدومين الوسيط
const HOOK = "https://my-store.rouni1921.workers.dev/api/webhook/";

export default function Webhook({ uid }) {
  const [data, setData] = useState(null);
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const ref = doc(db, "stores", uid, "private", "webhook");

  useEffect(() => {
    getDoc(ref).then(async (s) => {
      let hook = s.data();
      if (!hook?.token) {
        hook = { token: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("") };
        await mergeDoc(ref, hook);
      }
      setData(hook);
      setSecret(hook.secret || "");
    }).catch(() => setMessage("تعذر التحميل"));
  }, [uid]);

  const url = data ? HOOK + uid + "/" + data.token : "";
  return (
    <div className="card space-y-2">
      <p className="font-bold">التحديث التلقائي للحالات</p>
      <p className="text-sm">حالة الطلبيات المرسلة تتحدث وحدها كل بضع دقائق. وإذا كانت شركتك تدعم Webhook (مثل Yalidine و Maystro) الصق هذا الرابط في حسابك عندها لتحديث أسرع. لا تشاركه مع أحد.</p>
      <p dir="ltr" data-raw className="break-all rounded-xl bg-slate-100 p-2 text-xs">{url || "..."}</p>
      <button type="button" className="btn2 w-full" disabled={!url} onClick={() => navigator.clipboard.writeText(url).then(() => setMessage("تم النسخ ✅"))}>نسخ الرابط</button>
      <input className="input" dir="ltr" maxLength={200} autoComplete="off" type="password" placeholder="السر الذي تعطيه Yalidine (اختياري)" value={secret} onChange={(e) => setSecret(e.target.value.trim())} />
      <button type="button" className="btn2 w-full" disabled={!data} onClick={() => mergeDoc(ref, { secret }).then(() => setMessage("تم الحفظ ✅")).catch((e) => setMessage("تعذر الحفظ: " + e.code))}>حفظ السر</button>
      {message && <p className="text-center text-sm">{message}</p>}
    </div>
  );
}
