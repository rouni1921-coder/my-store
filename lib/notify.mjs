// تنبيهات تيليغرام وصفوف جوجل شيت. كل تاجر يستعمل بوته الخاص
import { readDoc } from "./db/core.mjs";
import { allowed, userFrom } from "./db/handler.mjs";
import { wilayas } from "./wilayas.js";
import { variantText } from "./pricing.mjs";

export const SHEET_URL = /^https:\/\/script\.google\.com\/(a\/)?(macros|[^/]+\/macros)\/s\/[A-Za-z0-9_-]{20,200}\/exec$/;

export const BOT_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/;

const telegram = (token, method, body) => fetch(`https://api.telegram.org/bot${token}/${method}`, {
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

const settings = (db, uid, name) => readDoc(db, `stores/${uid}/private/${name}`);
const linked = (t) => !!t && t.on !== false && BOT_TOKEN.test(t.token || "") && !!t.chat;
const sheetReady = (s) => !!s && s.on !== false && SHEET_URL.test(s.url || "") && !!s.key;

// آخر محاولة فعلية، تظهر للتاجر في صفحة التكاملات
async function record(db, uid, name, ok, what, now = Date.now()) {
  await db.prepare(
    `INSERT INTO docs (path, col, data) VALUES (?, ?, json_object(?, json(?)))
     ON CONFLICT(path) DO UPDATE SET data = json_set(docs.data, '$.' || ?, json(?))`
  ).bind(`stores/${uid}/private/notifyStatus`, `stores/${uid}/private`, name, JSON.stringify({ ok, what, at: now }), name, JSON.stringify({ ok, what, at: now })).run();
}

async function send(db, uid, config, text, what) {
  const ok = await telegram(config.token, "sendMessage", { chat_id: config.chat, text }).then((r) => r.ok === true).catch(() => false);
  await record(db, uid, "telegram", ok, what);
  return ok;
}

// المفتاح السري يتحقق منه سكربت الجدول، فلا يضيف أحد سطوراً بمعرفة الرابط فقط
async function append(db, uid, config, row, what) {
  const ok = await fetch(config.url, { method: "POST", body: JSON.stringify({ key: config.key, row }), signal: AbortSignal.timeout(8000) })
    .then(async (r) => r.ok && (await r.text()).trim() === "ok").catch(() => false);
  await record(db, uid, "sheets", ok, what);
  return ok;
}

const ALERTS = {
  "too-many": (e) => `⛔ محاولات متكررة (تم الحظر)\n${e.count} محاولات خلال 5 دقائق\nالرقم: ${e.phone}`,
  limit: (e) => `⛔ تجاوز حد الطلبيات (تم الحظر)\n${e.count} طلبيات خلال 12 ساعة\nالرقم: ${e.phone}`,
  suspicious: (e) => `⚠️ طلبية مشبوهة / مكررة\n${e.reason}\nالرقم: ${e.phone}\nتأكد قبل الإرسال.`,
};
const orderText = (o) => `🛒 طلبية جديدة\n${o.productName} × ${o.qty}\nالمجموع: ${o.total} دج\n${o.name} · ${o.phone}\n${[wilayas[o.wilaya - 1]?.name, o.commune].filter(Boolean).join("، ")}`;

export async function notify(env, events) {
  for (const e of events) {
    try {
      const bot = await settings(env.DB, e.uid, "telegram");
      if (ALERTS[e.type] && linked(bot) && bot.suspicious !== false) await send(env.DB, e.uid, bot, ALERTS[e.type](e), "تنبيه");
      if (e.type === "order") {
        if (linked(bot) && bot.orders !== false) await send(env.DB, e.uid, bot, orderText(e.order), "طلبية");
        const sheet = await settings(env.DB, e.uid, "sheets");
        if (sheetReady(sheet)) await append(env.DB, e.uid, sheet, sheetRow(e.id, e.order), "طلبية");
      }
    } catch (err) {
      console.error("notify", e.type, err.name);
    }
  }
}

/* ---------- التقرير اليومي ---------- */

const hourOf = (now) => new Date(now + 3600000).getUTCHours(); // توقيت الجزائر
async function lastDay(db, uid, now) {
  return db.prepare(
    `SELECT count(*) AS n, coalesce(sum(json_extract(data,'$.status') IN ('confirmed','shipping','delivered')), 0) AS confirmed,
       coalesce(sum(CASE WHEN json_extract(data,'$.status') != 'cancelled' THEN json_extract(data,'$.total') END), 0) AS total
     FROM docs WHERE col = ? AND json_extract(data,'$.createdAt') > ?`
  ).bind(`stores/${uid}/orders`, now - 86400000).first();
}

// تعمل كل 5 دقائق على دفعات صغيرة (حدود الخطة المجانية): من اختار هذه الساعة ولم يصله تقرير اليوم
const REPORTS = 8;
export async function dailyReports(env, now = Date.now()) {
  const day = new Date(now + 3600000).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare(
    `SELECT path FROM docs WHERE col >= 'stores/' AND col < 'stores0' AND col LIKE 'stores/%/private'
       AND (path LIKE '%/private/telegram' OR path LIKE '%/private/sheets') AND json_extract(data,'$.report') = ?
       AND coalesce(json_extract(data,'$.reportDay'), '') != ? LIMIT ?`
  ).bind(String(hourOf(now)), day, REPORTS).all();
  for (const { path } of results) {
    try {
      const [, uid, , name] = path.split("/");
      // نعلّم قبل الإرسال حتى لا يصل التقرير مرتين
      await env.DB.prepare("UPDATE docs SET data = json_set(data, '$.reportDay', ?) WHERE path = ?").bind(day, path).run();
      const config = await settings(env.DB, uid, name);
      if (!(name === "telegram" ? linked(config) : sheetReady(config))) continue;
      const stats = await lastDay(env.DB, uid, now);
      if (name === "telegram")
        await send(env.DB, uid, config, `📊 ملخص آخر 24 ساعة\nالطلبيات: ${stats.n}\nالمؤكدة: ${stats.confirmed}\nالمبلغ (دون الملغاة): ${stats.total} دج`, "التقرير اليومي");
      else await append(env.DB, uid, config, [new Date(now).toLocaleString("fr-DZ", { timeZone: "Africa/Algiers" }), "ملخص 24 ساعة", "", "", "", `المؤكدة: ${stats.confirmed}`, stats.n, stats.total, "", ""], "التقرير اليومي");
    } catch (err) {
      console.error("report", err.name);
    }
  }
}

/* ---------- أزرار صفحة التكاملات ---------- */

const say = (error) => Response.json({ error });

export async function handleTelegram(request, env) {
  try {
    const user = await userFrom(request);
    if (!user) return say("سجل الدخول من جديد");
    if (!user.emailVerified) return say("أكد بريدك الإلكتروني أولاً");
    if (!(await allowed(env.WRITES, user.uid))) return say("محاولات كثيرة، انتظر دقيقة");
    const { action, token, chat, url, key } = await request.json();

    if (action === "sheet") {
      if (!SHEET_URL.test(url || "") || !key) return say("الصق رابط Web App الذي ينتهي بـ exec");
      const ok = await append(env.DB, user.uid, { url, key }, ["اختبار الاتصال", "", "", "", "", "", "", "", "", ""], "اختبار");
      return ok ? Response.json({ ok }) : say("لم يرد الجدول. تأكد من النشر للجميع (Anyone) ومن لصق السكربت كما هو");
    }

    if (!BOT_TOKEN.test(token || "")) return say("رمز البوت غير صحيح، انسخه كاملاً من BotFather");
    if (action === "find") {
      const updates = await telegram(token, "getUpdates", { offset: -20 });
      if (!updates.ok) return say(updates.error_code === 409 ? "هذا البوت مستعمل في خدمة أخرى، أنشئ بوتاً جديداً" : "رمز البوت غير صحيح");
      const found = updates.result.map((u) => (u.message || u.channel_post || u.my_chat_member)?.chat?.id).filter(Boolean).at(-1);
      return found ? Response.json({ chat: String(found) }) : say("افتح بوتك واضغط Start وأرسل أي رسالة، ثم أعد المحاولة");
    }
    if (action === "test") {
      if (!/^-?\d{1,20}$/.test(chat || "")) return say("اجلب معرف المحادثة أولاً");
      const ok = await send(env.DB, user.uid, { token, chat }, "رسالة تجريبية من متجرك ✅", "اختبار");
      return ok ? Response.json({ ok }) : say("لم تُرسل الرسالة. تأكد أنك ضغطت Start في بوتك");
    }
    return say("طلب غير صالح");
  } catch {
    return say("تعذر الاتصال، حاول من جديد");
  }
}
