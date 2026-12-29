// Cloudflare: ملفات ثابتة في out/. و Vercel يعرض نفس الصفحات ويمرر البيانات إلى Cloudflare
const WORKER = "https://my-store.rouni1921.workers.dev";

export default {
  env: { NEXT_PUBLIC_DB: "d1" },
  ...(process.env.VERCEL
    ? {
        async rewrites() {
          return { beforeFiles: [
            { source: "/api/:path*", destination: WORKER + "/api/:path*" },
            { source: "/s/:path*", destination: "/store" },
          ] };
        },
        async redirects() {
          return [{
            source: "/s/:slug",
            has: [{ type: "query", key: "p", value: "(?<id>[A-Za-z0-9_-]+)" }],
            destination: "/s/:slug/p/:id",
            permanent: false,
          }];
        },
      }
    : { output: "export" }),
};
