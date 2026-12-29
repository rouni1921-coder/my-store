// الروابط القديمة ?p= تحول إلى صفحة المنتج المخزنة مؤقتاً
const WORKER = "https://my-store.rouni1921.workers.dev";

export default {
  // الموقعان يستعملان D1. Vercel (الذي يصل إليه الزبائن) يمرر طلبات البيانات إلى Cloudflare
  env: { NEXT_PUBLIC_DB: "d1", D1_REMOTE: process.env.VERCEL ? WORKER : "" },
  turbopack: { resolveAlias: process.env.VERCEL ? {} : { "firebase/firestore": "./lib/firestore-stub.js" } },
  async rewrites() {
    return { beforeFiles: process.env.VERCEL ? [{ source: "/api/db", destination: WORKER + "/api/db" }] : [] };
  },
  async redirects() {
    return [{
      source: "/s/:slug",
      has: [{ type: "query", key: "p", value: "(?<id>[A-Za-z0-9_-]+)" }],
      destination: "/s/:slug/p/:id",
      permanent: false,
    }];
  },
};
