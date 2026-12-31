// سيرفر Cloudflare: الصفحات ملفات ثابتة (بلا CPU)، والكود يخدم البيانات فقط
import { handleDb } from "../lib/db/handler.mjs";
import { storePage } from "../lib/db/store.mjs";
import { handleShip } from "../lib/ship.mjs";
import { cleanup } from "../lib/db/core.mjs";
import { removeImages } from "../lib/db/images.mjs";
import { handleTelegram, notify } from "../lib/notify.mjs";

export default {
  async scheduled(_event, env) {
    // كل ساعة: المحذوفات المنتهية ثم صورها
    await cleanup(env.DB);
    await removeImages(env);
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (pathname === "/api/db" || pathname === "/api/ship" || pathname === "/api/telegram") {
      if (request.method !== "POST") return new Response(null, { status: 405 });
      if (pathname === "/api/telegram") return handleTelegram(request, env);
      if (pathname === "/api/ship") return handleShip(request);
      return handleDb(request, () => env.DB, (events) => ctx.waitUntil(notify(env, events)));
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
