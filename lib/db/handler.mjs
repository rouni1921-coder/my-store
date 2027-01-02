// منطق /api/db على Cloudflare Worker
import { commit, count, get, listJSON, sold, throttle, DbError } from "./core.mjs";
import { firebaseConfig } from "../config.js";
import { clientIp, ipHashOf } from "./client.mjs";

// حدود الطلبات من Cloudflare (مجانية ولا تكتب في القاعدة)
export async function allowed(limiter, key) {
  if (!limiter || !key) return true;
  return (await limiter.limit({ key })).success;
}

// التحقق من هوية المستخدم عبر Firebase Auth، ونتذكر النتيجة دقيقة واحدة
const seen = new Map();
export async function userFrom(request) {
  const idToken = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!idToken) return null;
  const hit = seen.get(idToken);
  if (hit && hit.until > Date.now()) return hit.user;
  const res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + firebaseConfig.apiKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) throw new DbError("unauthenticated");
  const u = (await res.json()).users?.[0];
  if (!u || u.disabled) throw new DbError("unauthenticated");
  const user = { uid: u.localId, email: u.email, emailVerified: u.emailVerified === true };
  if (seen.size >= 200) seen.clear();
  // بريد غير مؤكد لا يُحفظ، حتى يظهر التأكيد فوراً
  if (user.emailVerified) seen.set(idToken, { user, until: Date.now() + 60000 });
  return user;
}

export async function handleDb(request, getDB, notify, after, env = {}) {
  const events = [];
  try {
    const text = await request.text();
    if (text.length > 400000) throw new DbError("invalid-argument");
    const { op, path, q, writes, dev, track } = JSON.parse(text);
    const address = await ipHashOf(request);
    if (!(await allowed(env.REQUESTS, address))) throw new DbError("too-many");
    const [db, user] = [await getDB(), await userFrom(request)];
    // تخمين القسائم: محاولات قليلة لغير صاحب المتجر
    const coupon = op === "get" && /^stores\/([^/]+)\/coupons\//.exec(String(path));
    if (coupon && coupon[1] !== user?.uid && !(await allowed(env.COUPONS, address))) throw new DbError("too-many");
    if (op === "get") return Response.json({ data: await get(db, user, path) });
    if (op === "list")
      return new Response(`{"docs":${await listJSON(db, user, path, q)}}`, { headers: { "Content-Type": "application/json" } });
    if (op === "count") return Response.json({ count: await count(db, user, path, q) });
    if (op === "sold") return Response.json({ rows: await sold(db, user, path) });
    if (op === "commit") { const ip = address; if (!user) await throttle(db, ip); else if (!(await allowed(env.WRITES, user.uid))) throw new DbError("too-many"); await commit(db, user, writes, Date.now(), { device: /^[a-z0-9]{16,40}$/.test(dev || "") ? dev : "", ip, events }); after?.({ db, user, writes, events, meta: { ip: clientIp(request), ua: request.headers.get("user-agent"), track } }); return Response.json({ ok: true }); }
    throw new DbError("invalid-argument");
  } catch (e) {
    const code = e instanceof DbError ? e.code : "unavailable";
    if (code === "unavailable") console.error("db", e.message);
    return Response.json({ error: code }, { status: code === "unavailable" ? 500 : 403 });
  } finally {
    // تيليغرام وجوجل شيت بعد الرد، حتى لا ينتظر الزبون
    if (events.length) notify?.(events);
  }
}
