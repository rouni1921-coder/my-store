// سيرفر Cloudflare: الصفحات ملفات ثابتة (بلا CPU)، والكود يخدم البيانات فقط
import { handleDb } from "../lib/db/handler.mjs";
import { storePage } from "../lib/db/store.mjs";
import { handleShip } from "../lib/ship.mjs";
import { cleanup } from "../lib/db/core.mjs";
import { removeImages } from "../lib/db/images.mjs";
import { handleTelegram, notify } from "../lib/notify.mjs";
import { handleTrack, handleWebhook, syncDue } from "../lib/sync.mjs";
import { afterCommit, flush } from "../lib/capi.mjs";
import { sitemap, storeHtml } from "../lib/seo.mjs";

export default {
  async scheduled(event, env) {
    // كل 5 دقائق: حالة الطرود من الشركات
    if (event.cron === "*/5 * * * *") {
      await syncDue(env);
      return flush(env.DB); // أحداث تنتظر التأكيد أو إعادة المحاولة
    }
    // كل ساعة: المحذوفات المنتهية ثم صورها
    await cleanup(env.DB);
    await removeImages(env);
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname.startsWith("/api/webhook/")) return handleWebhook(request, env, ctx);
    if (pathname === "/sitemap.xml") return sitemap(env);
    if (pathname.startsWith("/s/")) return storeHtml(request, env);
    if (pathname === "/api/track") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      return handleTrack(request, env);
    }
    if (pathname === "/api/db" || pathname === "/api/ship" || pathname === "/api/telegram") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (pathname === "/api/telegram") return handleTelegram(request, env);
      if (pathname === "/api/ship") return handleShip(request);
      return handleDb(request, () => env.DB, (events) => ctx.waitUntil(notify(env, events)), (done) => ctx.waitUntil(afterCommit(done.db, done)));
    }
    if (pathname === "/api/store") {
      const cache = globalThis.caches?.default;
      const hit = await cache?.match(request);
      if (hit) return hit;
      try {
        const data = await storePage(env.DB, url.searchParams.get("slug"), url.searchParams.get("id"));
        const res = new Response(`{"data":${data}}`, { headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=0, s-maxage=60",
        } });
        if (cache) ctx.waitUntil(cache.put(request, res.clone()));
        return res;
      } catch (e) {
        console.error("store", e.message);
        return Response.json({ error: "unavailable" }, { status: 500 });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
