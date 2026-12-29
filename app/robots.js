export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api/"] },
    sitemap: "https://my-store.rouni1921.workers.dev/sitemap.xml",
  };
}
