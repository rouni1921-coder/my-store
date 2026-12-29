// سيرفر Cloudflare: قاعدة البيانات فقط (خفيف على CPU). الصفحات يعرضها Vercel
import { handleDb } from "../lib/db/handler.mjs";

const SITE = "https://my-store-six-pearl.vercel.app";

export default {
  async fetch(request, env) {
    const { pathname, search } = new URL(request.url);
    if (pathname !== "/api/db") return Response.redirect(SITE + pathname + search, 302);
    if (request.method !== "POST") return new Response(null, { status: 405 });
    return handleDb(request, () => env.DB);
  },
};
