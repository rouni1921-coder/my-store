// منطق /api/db، مشترك بين Next.js وسيرفر Cloudflare الصغير
import { commit, count, get, listJSON, sold, DbError } from "./core.mjs";
import { firebaseConfig } from "../config.js";
import { clientIp, ipHashOf } from "./client.mjs";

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

// حد تقريبي لكتابات الزبائن من نفس العنوان (في الذاكرة، بلا تخزين).
// واسع لأن شبكات الهاتف تشارك نفس العنوان بين زبائن كثيرين
const hits = new Map();
const WINDOW = 10 * 60 * 1000, MAX_WRITES = 60;
function throttle(request, now = Date.now()) {
  const ip = clientIp(request);
  // بلا عنوان حقيقي (وسيط لا يمرره): لا نحد، وإلا رُفضت طلبيات حقيقية
  if (!ip) return;
  let h = hits.get(ip);
  if (!h || h.until < now) {
    if (hits.size >= 1000) hits.clear();
    hits.set(ip, (h = { n: 0, until: now + WINDOW }));
  }
  if (++h.n > MAX_WRITES) throw new DbError("too-many");
}

export async function handleDb(request, getDB, notify) {
  const events = [];
  try {
    const text = await request.text();
    if (text.length > 400000) throw new DbError("invalid-argument");
    const { op, path, q, writes, dev } = JSON.parse(text);
    const [db, user] = [await getDB(), await userFrom(request)];
    if (op === "get") return Response.json({ data: await get(db, user, path) });
    if (op === "list")
      return new Response(`{"docs":${await listJSON(db, user, path, q)}}`, { headers: { "Content-Type": "application/json" } });
    if (op === "count") return Response.json({ count: await count(db, user, path, q) });
    if (op === "sold") return Response.json({ rows: await sold(db, user, path) });
    if (op === "commit") { if (!user) throttle(request); await commit(db, user, writes, Date.now(), { device: /^[a-z0-9]{16,40}$/.test(dev || "") ? dev : "", ip: await ipHashOf(request), events }); return Response.json({ ok: true }); }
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
