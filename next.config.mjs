// الروابط القديمة ?p= تحول إلى صفحة المنتج المخزنة مؤقتاً
export default {
  // Vercel يبقى على Firestore، و Cloudflare يستعمل D1
  env: { NEXT_PUBLIC_DB: process.env.VERCEL ? "firestore" : "d1" },
  turbopack: { resolveAlias: process.env.VERCEL ? {} : { "firebase/firestore": "./lib/firestore-stub.js" } },
  async redirects() {
    return [{
      source: "/s/:slug",
      has: [{ type: "query", key: "p", value: "(?<id>[A-Za-z0-9_-]+)" }],
      destination: "/s/:slug/p/:id",
      permanent: false,
    }];
  },
};
