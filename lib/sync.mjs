// مزامنة حالة الطلبيات مع شركات التوصيل: دورياً، بزر التتبع، أو بإشعار Webhook
import { readDoc, throttle } from "./db/core.mjs";
import { userFrom } from "./db/handler.mjs";
import { track } from "./track.mjs";
import { couriers } from "./couriers.mjs";
import { OPEN, SYNC_FROM } from "./status.mjs";

const BATCH = 12; // حدود الخطة المجانية في كل تشغيل
const MAX_AGE = 60 * 24 * 60 * 60 * 1000;
const marks = (list) => list.map(() => "?").join(",");
// نفس شرط الفهرس docs_sync
const WAITING = `json_extract(data,'$.tracking') IS NOT NULL AND json_extract(data,'$.status') IN (${OPEN.map((s) => `'${s}'`).join(",")})`;

// يطبق رد الشركة. التغيير مشروط بالحالة الحالية، فإعادة نفس الإشعار لا تفعل شيئاً
export async function apply(db, path, tracking, found, now) {
  await db.prepare(
    "UPDATE docs SET data = json_set(data, '$.syncedAt', ?, '$.courierLabel', ?, '$.courierPlace', ?) WHERE path = ? AND json_extract(data,'$.tracking') = ?"
  ).bind(now, found.label, found.place, path, tracking).run();
  const from = SYNC_FROM[found.status];
  if (!from) return false;
  const r = await db.prepare(
    `UPDATE docs SET data = json_set(data, '$.status', ?, '$.statusBy', 'courier', '$.statusAt', ?)
     WHERE path = ? AND json_extract(data,'$.tracking') = ? AND json_extract(data,'$.status') IN (${marks(from)})`
  ).bind(found.status, now, path, tracking, ...from).run();
  return r.meta.changes === 1;
}

// يقرأ من الشركة بمفاتيح التاجر المحفوظة. عند الفشل نؤخر الطلبية حتى يأتي دور غيرها
async function syncOne(db, path, order, keys, now) {
  try {
    const found = await track(order.courier, keys?.[order.courier], order.tracking);
    const changed = await apply(db, path, order.tracking, found, now);
    return { ...found, changed };
  } catch (e) {
    await db.prepare("UPDATE docs SET data = json_set(data, '$.syncedAt', ?) WHERE path = ?").bind(now, path).run();
    throw e;
  }
}

async function run(db, rows, now) {
  const keys = new Map();
  for (const row of rows) {
    const uid = row.path.split("/")[1];
    try {
      if (!keys.has(uid)) keys.set(uid, await readDoc(db, `stores/${uid}/private/couriers`));
      await syncOne(db, row.path, JSON.parse(row.data), keys.get(uid), now);
    } catch (e) {
      console.error("sync", e.message);
    }
  }
}

export async function syncDue(env, now = Date.now()) {
  const { results } = await env.DB.prepare(
    `SELECT path, data FROM docs WHERE ${WAITING} AND json_extract(data,'$.createdAt') > ?
     ORDER BY coalesce(json_extract(data,'$.syncedAt'), 0) LIMIT ?`
  ).bind(now - MAX_AGE, BATCH).all();
  await run(env.DB, results, now);
}

// POST /api/track {id}: زر "تتبع الطرد"
export async function handleTrack(request, env) {
  try {
    const user = await userFrom(request);
    if (!user?.emailVerified) return Response.json({ error: "سجل الدخول من جديد وأكد بريدك الإلكتروني" });
    const { id } = await request.json();
    if (!/^[A-Za-z0-9_-]{1,60}$/.test(id || "")) return Response.json({ error: "طلب غير صالح" });
    const path = `stores/${user.uid}/orders/${id}`;
    const order = await readDoc(env.DB, path);
    if (!order?.tracking) return Response.json({ error: "الطلبية لم تُرسل إلى شركة" });
    const found = await syncOne(env.DB, path, order, await readDoc(env.DB, `stores/${user.uid}/private/couriers`), Date.now());
    const status = (await readDoc(env.DB, path)).status;
    return Response.json({ status, label: found.label, place: found.place, events: found.events });
  } catch (e) {
    return Response.json({ error: e.message === "keys" ? "مفاتيح الشركة غير صحيحة أو محذوفة" : "لم ترد الشركة، حاول لاحقاً" });
  }
}

/* ---------- Webhook ---------- */

const same = (a, b) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return diff === 0;
};
async function hmac(secret, body) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
// أرقام التتبع الموجودة في الإشعار، مهما كان شكله
export function trackingsIn(value, out = new Set(), depth = 0) {
  if (out.size >= 10 || depth > 6 || !value || typeof value !== "object") return out;
  for (const [k, v] of Object.entries(value)) {
    if (/^(tracking|tracking_number|trackingnumber|display_id)$/i.test(k) && (typeof v === "string" || typeof v === "number")) {
      const t = String(v).trim();
      if (t && t.length <= 60 && out.size < 10) out.add(t);
    } else trackingsIn(v, out, depth + 1);
  }
  return out;
}

// /api/webhook/{uid}/{token}
// الإشعار مجرد تنبيه: الحالة نقرأها نحن من الشركة، فلا يقدر أحد أن يزورها
export async function handleWebhook(request, env, ctx) {
  const url = new URL(request.url);
  const [, , , uid, token] = url.pathname.split("/");
  const no = () => new Response("unauthorized", { status: 401 });
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid || "") || !/^[a-f0-9]{32}$/.test(token || "")) return no();
  const hook = await readDoc(env.DB, `stores/${uid}/private/webhook`);
  if (!hook?.token || !same(hook.token, token)) return no();
  // Yalidine تتحقق من الرابط بإرجاع crc_token
  if (request.method === "GET") {
    const crc = url.searchParams.get("crc_token") || "ok";
    return new Response(crc.slice(0, 200), { headers: { "Content-Type": "text/plain", "X-Content-Type-Options": "nosniff" } });
  }
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (Number(request.headers.get("content-length")) > 100000) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > 100000) return new Response(null, { status: 413 });
  const signature = request.headers.get("x-yalidine-signature");
  // إذا حفظ التاجر سر Yalidine فإشعاراتها يجب أن تكون موقعة به
  if (signature && hook.secret && !same(signature, await hmac(hook.secret, body))) return no();
  let payload;
  try { payload = JSON.parse(body); } catch { return new Response("bad request", { status: 400 }); }
  try { await throttle(env.DB, "hook:" + uid); } catch { return new Response("slow down", { status: 429 }); }
  const list = [...trackingsIn(payload)];
  if (list.length) {
    ctx.waitUntil((async () => {
      const { results } = await env.DB.prepare(
        `SELECT path, data FROM docs WHERE col = ? AND ${WAITING} AND json_extract(data,'$.tracking') IN (${marks(list)}) LIMIT 10`
      ).bind(`stores/${uid}/orders`, ...list).all();
      // إذا حفظ التاجر سر Yalidine فإشعار بلا توقيع لا يحرك طلبيات عائلة Yalidine
      const trusted = results.filter((r) => signature || !hook.secret || couriers[JSON.parse(r.data).courier]?.api !== "yalidine");
      await run(env.DB, trusted, Date.now());
    })());
  }
  return new Response("ok");
}
