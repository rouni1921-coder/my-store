// تنبيهات تيليغرام وصفوف جوجل شيت. السر TELEGRAM_BOT_TOKEN يُضاف في Cloudflare
import { readDoc } from "./db/core.mjs";
import { userFrom } from "./db/handler.mjs";
import { wilayas } from "./wilayas.js";
import { variantText } from "./pricing.mjs";

export const SHEET_URL = /^https:\/\/script\.google\.com\/(a\/)?(macros|[^/]+\/macros)\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;

const telegram = (env, method, body) => fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}),
  signal: AbortSignal.timeout(8000),
}).then((r) => r.json());

// لا نترك اسم الزبون يتحول إلى صيغة في الجدول، ونحفظ صفر الهاتف
const cell = (v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v);

export function sheetRow(id, o) {
  return [
    new Date(o.createdAt).toLocaleString("fr-DZ", { timeZone: "Africa/Algiers" }),
    cell(o.name), "'" + o.phone, wilayas[o.wilaya - 1]?.name || "", cell(o.commune),
    cell(o.productName + (variantText(o) ? " (" + variantText(o) + ")" : "") + (o.bumpName ? " + " + o.bumpName : "")), o.qty, o.total,
    { home: "للمنزل", desk: "للمكتب", digital: "رقمي" }[o.type], id,
  ];
}

export async function notify(env, events) {
  for (const e of events) {
    try {
      if (["too-many", "limit", "suspicious"].includes(e.type) && env.TELEGRAM_BOT_TOKEN) {
        const chat = (await readDoc(env.DB, `stores/${e.uid}/private/telegram`))?.chat;
        if (chat) await telegram(env, "sendMessage", { chat_id: chat,
          text: e.type === "too-many" ? `⛔ محاولات متكررة (تم الحظر)\n${e.count} محاولات خلال 5 دقائق\nالرقم: ${e.phone}`
            : e.type === "limit" ? `⛔ تجاوز حد الطلبيات (تم الحظر)\n${e.count} طلبيات خلال 12 ساعة\nالرقم: ${e.phone}`
            : `⚠️ طلبية مشبوهة / مكررة\n${e.reason}\nالرقم: ${e.phone}\nتأكد قبل الإرسال.` });
      }
      if (e.type === "order") {
        const sheet = await readDoc(env.DB, `stores/${e.uid}/private/sheets`);
        // المفتاح السري يتحقق منه سكربت الجدول، فلا يضيف أحد سطوراً بمعرفة الرابط فقط
        if (SHEET_URL.test(sheet?.url || "") && sheet.key)
          await fetch(sheet.url, { method: "POST", body: JSON.stringify({ key: sheet.key, row: sheetRow(e.id, e.order) }), signal: AbortSignal.timeout(8000) });
      }
    } catch (err) {
      console.error("notify", e.type, err.name);
    }
  }
}

// رمز ربط خاص بكل متجر، لا يمكن تخمينه
async function linkCode(env, uid) {
  const data = new TextEncoder().encode(uid + "|" + env.TELEGRAM_BOT_TOKEN);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handleTelegram(request, env) {
  try {
    const user = await userFrom(request);
    if (!user) return Response.json({ error: "سجل الدخول من جديد" });
    if (!user.emailVerified) return Response.json({ error: "أكد بريدك الإلكتروني أولاً" });
    if (!env.TELEGRAM_BOT_TOKEN) return Response.json({ error: "البوت غير مفعل بعد: أضف TELEGRAM_BOT_TOKEN في Cloudflare" });
    const { action } = await request.json();
    const path = `stores/${user.uid}/private/telegram`;
    const save = (data) => env.DB.prepare(
      "INSERT INTO docs (path, col, data) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET data = excluded.data"
    ).bind(path, `stores/${user.uid}/private`, JSON.stringify(data)).run();
    if (action === "unlink") {
      await save({});
      return Response.json({ linked: false });
    }
    const code = await linkCode(env, user.uid);
    if (action === "check") {
      // آخر 100 رسالة وصلت البوت
      const updates = await telegram(env, "getUpdates", { offset: -100 });
      const found = updates.result?.findLast((u) => u.message?.text === "/start " + code);
      if (found) {
        await save({ chat: found.message.chat.id });
        await telegram(env, "sendMessage", { chat_id: found.message.chat.id, text: "تم ربط متجرك ✅ ستصلك تنبيهات الطلبيات المشبوهة هنا." });
        return Response.json({ linked: true });
      }
    }
    const linked = !!(await readDoc(env.DB, path))?.chat;
    const bot = (await telegram(env, "getMe")).result?.username;
    if (!bot) return Response.json({ error: "مفتاح البوت غير صحيح" });
    return Response.json({ linked, url: `https://t.me/${bot}?start=${code}` });
  } catch {
    return Response.json({ error: "تعذر الاتصال بتيليغرام، حاول من جديد" });
  }
}
