export default function sitemap() {
  return ["/", "/signup", "/login"].map((p) => ({ url: "https://my-store.rouni1921.workers.dev" + p }));
}
