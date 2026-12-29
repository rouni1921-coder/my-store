// سيرفر Cloudflare: الصفحات ملفات ثابتة (بلا CPU)، والكود يخدم البيانات فقط
import { handleDb } from "../lib/db/handler.mjs";
import { storePage } from "../lib/db/store.mjs";
import { handleShip } from "../lib/ship.mjs";

export default {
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
        const res = Response.json({ data }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=120" } });
        if (cache) ctx.waitUntil(cache.put(request, res.clone()));
        return res;
      } catch (e) {
        console.error("store", e.message);
        return Response.json({ error: "unavailable" }, { status: 500 });
      }
    }
    if (pathname.startsWith("/s/")) {
      // الروابط القديمة ?p=
      const p = url.searchParams.get("p");
      if (p && /^[A-Za-z0-9_-]+$/.test(p)) {
        url.searchParams.delete("p");
        url.pathname = pathname.replace(/\/$/, "") + "/p/" + p;
        return Response.redirect(url.toString(), 302);
      }
      return env.ASSETS.fetch(new URL("/store", url));
    }
    return env.ASSETS.fetch(request);
  },
};
