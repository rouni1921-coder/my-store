// سيرفر Cloudflare: الصفحات ملفات ثابتة (بلا CPU)، والكود يخدم البيانات فقط
import { handleDb } from "../lib/db/handler.mjs";
import { storePage } from "../lib/db/store.mjs";
import { handleShip } from "../lib/ship.mjs";
import { cleanup } from "../lib/db/core.mjs";
import { removeImages } from "../lib/db/images.mjs";

export default {
  async scheduled(event, env) {
    // التنظيف مرة في اليوم، والصور كل ساعة (20 في كل مرة)
    if (event.cron === "17 3 * * *") await cleanup(env.DB);
    else await removeImages(env);
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname === "/api/db" || pathname === "/api/ship") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      return pathname === "/api/db" ? handleDb(request, () => env.DB) : handleShip(request);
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
          // Vercel يحفظ الرد دقيقة، فلا يصل زبائنه إلى السيرفر في كل زيارة
          "Vercel-CDN-Cache-Control": "max-age=60",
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
