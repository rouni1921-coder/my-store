// Conversions API: إرسال الشراء من السيرفر إلى فيسبوك وتيك توك
// كل طلبية تنتظر في طابور (col = capi) حتى يحين إرسالها: فور الطلب أو بعد التأكيد
import { readDocs } from "./db/core.mjs";

export const CAPI_MS = 7 * 24 * 60 * 60 * 1000; // فيسبوك لا يقبل أقدم من 7 أيام
const MAX_TRIES = 5;
const RETRY_MS = 5 * 60 * 1000;
const FB = /^[0-9]{5,20}$/, TT = /^[A-Z0-9]{10,40}$/i;
const text = (v, max = 300) => (typeof v === "string" && v ? v.slice(0, max) : undefined);

const platforms = (pixels, keys) => [
  FB.test(pixels?.facebook || "") && keys?.fbToken && "facebook",
  TT.test(pixels?.tiktok || "") && keys?.ttToken && "tiktok",
].filter(Boolean);

export async function enqueue(db, { uid, id, order }, meta = {}, now = Date.now()) {
  const [pixels, keys] = await readDocs(db, [`stores/${uid}/config/pixels`, `stores/${uid}/private/capi`]);
  if (!platforms(pixels, keys).length) return;
  const track = meta.track || {};
  const row = {
    uid, id, at: now, value: order.total, phone: order.phone,
    when: keys.purchaseOn === "confirmed" ? "confirmed" : "order",
    ip: text(meta.ip, 60), ua: text(meta.ua), url: /^https:\/\//.test(track.url || "") ? text(track.url, 500) : undefined,
    fbp: text(track.fbp), fbc: text(track.fbc, 500), ttp: text(track.ttp), ttclid: text(track.ttclid, 500),
  };
  await db.prepare("INSERT OR IGNORE INTO docs (path, col, data) VALUES (?, 'capi', ?)").bind(`capi/${uid}_${id}`, JSON.stringify(row)).run();
}

export async function sha256(value) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

const post = (url, headers, body) => fetch(url, {
  method: "POST", headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
});

const senders = {
  async facebook(row, pixels, keys, time) {
    const res = await post(`https://graph.facebook.com/v25.0/${pixels.facebook}/events?access_token=${encodeURIComponent(keys.fbToken)}`, {}, {
      data: [{
        event_name: "Purchase", event_time: time, event_id: row.id, action_source: "website", event_source_url: row.url,
        user_data: {
          ph: [await sha256("213" + row.phone.slice(1))], country: [await sha256("dz")],
          client_ip_address: row.ip, client_user_agent: row.ua, fbp: row.fbp, fbc: row.fbc,
        },
        custom_data: { currency: "DZD", value: row.value },
      }],
      ...(keys.fbTest && { test_event_code: keys.fbTest }),
    });
    const out = await res.json().catch(() => null);
    if (!res.ok) throw new Error(out?.error?.message || "HTTP " + res.status);
  },
  async tiktok(row, pixels, keys, time) {
    const res = await post("https://business-api.tiktok.com/open_api/v1.3/event/track/", { "Access-Token": keys.ttToken }, {
      event_source: "web", event_source_id: pixels.tiktok,
      data: [{
        event: "CompletePayment", event_time: time, event_id: row.id,
        user: { phone: await sha256("+213" + row.phone.slice(1)), ip: row.ip, user_agent: row.ua, ttp: row.ttp, ttclid: row.ttclid },
        page: { url: row.url },
        properties: { currency: "DZD", value: row.value },
      }],
      ...(keys.ttTest && { test_event_code: keys.ttTest }),
    });
    const out = await res.json().catch(() => null);
    if (!res.ok || out?.code !== 0) throw new Error(out?.message || "HTTP " + res.status);
  },
};

// يرسل ما حان وقته. uid اختياري: طلبيات متجر واحد
export async function flush(db, uid, now = Date.now()) {
  const { results } = await db.prepare(
    `SELECT c.path AS path, c.data AS data FROM docs c
     JOIN docs o ON o.path = 'stores/' || json_extract(c.data,'$.uid') || '/orders/' || json_extract(c.data,'$.id')
     WHERE c.col = 'capi' AND (? = '' OR json_extract(c.data,'$.uid') = ?) AND json_extract(c.data,'$.at') > ?
       AND coalesce(json_extract(c.data,'$.lock'), 0) < ?
       AND (json_extract(c.data,'$.when') = 'order' OR json_extract(o.data,'$.status') IN ('confirmed','shipping','delivered'))
     LIMIT 10`
  ).bind(uid || "", uid || "", now - CAPI_MS, now).all();
  for (const { path, data } of results) {
    // حجز: لا يرسلها تشغيلان معاً
    const claim = await db.prepare(
      "UPDATE docs SET data = json_set(data, '$.lock', ?) WHERE path = ? AND coalesce(json_extract(data,'$.lock'), 0) < ?"
    ).bind(now + 60000, path, now).run();
    if (claim.meta.changes === 1) await send(db, path, JSON.parse(data), now);
  }
}

async function send(db, path, row, now) {
  const [pixels, keys] = await readDocs(db, [`stores/${row.uid}/config/pixels`, `stores/${row.uid}/private/capi`]);
  const time = Math.floor((row.when === "order" ? row.at : now) / 1000);
  const done = row.done || [], status = {};
  let failed = false;
  for (const name of platforms(pixels, keys)) {
    if (done.includes(name)) continue;
    try {
      await senders[name](row, pixels, keys, time);
      done.push(name);
      status[name] = { ok: true, at: now };
    } catch (e) {
      failed = true;
      status[name] = { ok: false, at: now, error: String(e.message).slice(0, 200) };
    }
  }
  const tries = (row.tries || 0) + 1;
  if (!failed || tries >= MAX_TRIES) await db.prepare("DELETE FROM docs WHERE path = ?").bind(path).run();
  else await db.prepare("UPDATE docs SET data = ? WHERE path = ?")
    .bind(JSON.stringify({ ...row, done, tries, lock: now + RETRY_MS * tries }), path).run();
  // آخر نتيجة لكل منصة يراها التاجر في الإعدادات
  if (Object.keys(status).length) await db.prepare(
    `INSERT INTO docs (path, col, data) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET data = json_patch(docs.data, excluded.data)`
  ).bind(`stores/${row.uid}/private/capiStatus`, `stores/${row.uid}/private`, JSON.stringify(status)).run();
}

// بعد كل حفظ ناجح: طلبية جديدة تدخل الطابور، وتغيير الحالة يرسل ما انتظر التأكيد
export async function afterCommit(db, { events, writes, user, meta }) {
  try {
    const orders = events.filter((e) => e.type === "order");
    for (const e of orders) await enqueue(db, e, meta);
    const uid = orders[0]?.uid ||
      (user && (writes || []).some((w) => w.path?.startsWith(`stores/${user.uid}/orders/`)) ? user.uid : null);
    if (uid) await flush(db, uid);
  } catch (e) {
    console.error("capi", e.message);
  }
}
