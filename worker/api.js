// سيرفر Cloudflare: الصفحات ملفات ثابتة (بلا CPU)، والكود يخدم البيانات فقط
import { allowed, handleDb } from "../lib/db/handler.mjs";
import { ipHashOf } from "../lib/db/client.mjs";
import { setKey } from "../lib/db/seal.mjs";
import { storePage } from "../lib/db/store.mjs";
import { handleShip } from "../lib/ship.mjs";
import { cleanup } from "../lib/db/core.mjs";
import { removeImages } from "../lib/db/images.mjs";
import { dailyReports, handleTelegram, notify } from "../lib/notify.mjs";
import { handleTrack, handleWebhook, syncDue } from "../lib/sync.mjs";
import { afterCommit, flush } from "../lib/capi.mjs";
import { sitemap, storeHtml } from "../lib/seo.mjs";

// مفتاح كاش موحّد حتى يمكن مسحه لاحقاً
const storeKey = (origin, slug, id) =>
  origin + "/api/store?slug=" + encodeURIComponent(String(slug || "").toLowerCase()) +
  (id ? "&id=" + encodeURIComponent(id) : "");

// مسح كاش المتجر والمنتجات بعد أي حفظ أو حذف
async function purgeStore(origin, db, writes) {
  const cache = globalThis.caches?.default;
  if (!cache) return;
  const changed = new Map();
  for (const w of writes || []) {
    const [a, uid, sub, id] = String(w.path).split("/");
    if (a !== "stores" || (sub && !["products", "pages", "config"].includes(sub))) continue;
    const ids = changed.get(uid) || new Set();
    ids.add(sub === "products" || sub === "pages" ? id : "*");
    changed.set(uid, ids);
  }
  for (const [uid, ids] of changed) {
    try {
      const row = await db.prepare("SELECT data FROM docs WHERE path = ?").bind("stores/" + uid).first();
      const slug = row && JSON.parse(row.data).slug;
      if (!slug) continue;
      const col = "stores/" + uid + "/products";
      const targets = new Set([...ids].filter((i) => i !== "*"));
      const extra = ids.has("*")
        ? await db.prepare("SELECT path FROM docs WHERE col = ? LIMIT 20").bind(col).all()
        : await db.prepare("SELECT path FROM docs WHERE col = ? AND json_extract(data,'$.bump') IN (SELECT value FROM json_each(?)) LIMIT 10")
            .bind(col, JSON.stringify([...targets])).all();
      for (const r of extra.results) targets.add(r.path.split("/").pop());
      const page = origin + "/s/" + slug;
      const keys = [storeKey(origin, slug), page];
      for (const id of [...targets].slice(0, 20)) keys.push(storeKey(origin, slug, id), page + "/p/" + id);
      await Promise.all(keys.map((k) => cache.delete(k)));
    } catch (e) {
      console.error("purge", e.message);
    }
  }
}

export default {
  async scheduled(event, env) {
    setKey(env.DATA_KEY);
    // كل 5 دقائق: حالة الطرود من الشركات
    if (event.cron === "*/5 * * * *") {
      await syncDue(env);
      return flush(env.DB); // أحداث تنتظر التأكيد أو إعادة المحاولة
    }
    // كل 5 دقائق بموعد منفصل: التقارير اليومية
    if (event.cron === "2-59/5 * * * *") return dailyReports(env);
    // كل ساعة: المحذوفات المنتهية ثم صورها
    await cleanup(env.DB);
    await removeImages(env);
  },
  async fetch(request, env, ctx) {
    setKey(env.DATA_KEY);
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname.startsWith("/api/webhook/")) return handleWebhook(request, env, ctx);
    if (pathname === "/sitemap.xml") return sitemap(env);
    if (pathname.startsWith("/s/")) {
      const cache = request.method === "GET" ? globalThis.caches?.default : undefined;
      const key = url.origin + pathname.replace(/\/+$/, "");
      const hit = await cache?.match(key);
      if (hit) return hit;
      const page = await storeHtml(request, env);
      if (!cache || page.status !== 200) return page;
      const res = new Response(page.body, page);
      res.headers.set("Cache-Control", "public, max-age=0, s-maxage=300");
      ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    }
    if (pathname === "/api/track") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      return handleTrack(request, env);
    }
    if (pathname === "/api/db" || pathname === "/api/ship" || pathname === "/api/telegram") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (pathname === "/api/telegram") return handleTelegram(request, env);
      if (pathname === "/api/ship") return handleShip(request, env);
      return handleDb(request, () => env.DB, (events) => ctx.waitUntil(notify(env, events)),
        (done) => ctx.waitUntil(Promise.all([afterCommit(done.db, done), purgeStore(url.origin, done.db, done.writes)])), env);
    }
    if (pathname === "/api/store") {
      const cache = globalThis.caches?.default;
      const key = storeKey(url.origin, url.searchParams.get("slug"), url.searchParams.get("id"));
      const hit = await cache?.match(key);
      if (hit) return hit;
      if (!(await allowed(env.REQUESTS, await ipHashOf(request)))) return Response.json({ error: "too-many" }, { status: 429 });
      try {
        const data = await storePage(env.DB, url.searchParams.get("slug"), url.searchParams.get("id"));
        const res = new Response(`{"data":${data}}`, { headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=0, s-maxage=300",
        } });
        if (cache) ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      } catch (e) {
        console.error("store", e.message);
        return Response.json({ error: "unavailable" }, { status: 500 });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
