export const dynamic = "force-static";
export default function sitemap() {
  return ["/", "/signup"].map((p) => ({ url: "https://my-store-six-pearl.vercel.app" + p }));
}
