// خريطة الموقع وعناوين صفحات المتاجر والمنتجات لمحركات البحث
import { storePage } from "./db/store.mjs";

export const SITE = "https://homezezylife.comni.site";
export const BRAND = "homez ezy life";
const esc = (v) => String(v).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]);

export async function sitemapXml(db) {
  const { results: stores } = await db.prepare(
    "SELECT substr(path, 8) AS uid, json_extract(data,'$.slug') AS slug FROM docs WHERE col = 'stores' AND json_extract(data,'$.active') = 1 LIMIT 5000"
  ).bind().all();
  const slugs = new Map(stores.filter((s) => /^[a-z0-9-]{3,30}$/.test(s.slug || "")).map((s) => [s.uid, s.slug]));
  const { results: products } = await db.prepare(
    "SELECT path FROM docs WHERE col >= 'stores/' AND col < 'stores0' AND col LIKE 'stores/%/products' LIMIT 40000"
  ).bind().all();
  const urls = ["/", "/signup", ...[...slugs.values()].map((s) => "/s/" + s)];
  for (const { path } of products) {
    const [, uid, , id] = path.split("/");
    if (slugs.has(uid) && /^[A-Za-z0-9_-]{1,40}$/.test(id)) urls.push(`/s/${slugs.get(uid)}/p/${id}`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `<url><loc>${esc(SITE + u)}</loc></url>`).join("\n") + "\n</urlset>\n";
}

export async function sitemap(env) {
  return new Response(await sitemapXml(env.DB), { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
}

export async function pageMeta(db, pathname) {
  const [, , slug, , id] = pathname.split("/");
  const data = JSON.parse(await storePage(db, slug, id));
  if (!data) return null;
  const product = data.product;
  const title = (product ? `${product.name} | ${data.store.name}` : data.store.name) + ` | ${BRAND}`;
  const description = (product?.description || `تسوق من ${data.store.name} والدفع عند الاستلام.`).replace(/\s+/g, " ").slice(0, 160);
  const image = product?.image?.startsWith("https://") ? product.image : SITE + "/icon-512.png";
  return { title, description, image, url: SITE + "/s/" + data.store.slug + (product ? "/p/" + product.id : "") };
}

export async function storeHtml(request, env) {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new Request(new URL("/store", url)));
  let meta = null;
  try { meta = await pageMeta(env.DB, url.pathname); } catch (e) { console.error("seo", e.message); }
  if (!meta || page.status !== 200) return page;
  const content = (value) => ({ element: (el) => el.setAttribute("content", value) });
  const res = new HTMLRewriter()
    .on("title", { element: (el) => el.setInnerContent(meta.title) })
    .on('meta[name="description"]', content(meta.description))
    .on('meta[property^="og:"]', { element: (el) => el.remove() })
    .on("head", { element: (el) => el.append(
      `<link rel="canonical" href="${esc(meta.url)}">` +
      [["title", meta.title], ["description", meta.description], ["image", meta.image], ["url", meta.url], ["site_name", BRAND], ["type", "website"]]
        .map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`).join(""), { html: true }) })
    .transform(page);
  res.headers.delete("etag"); // المحتوى تغير عن الملف الأصلي
  return res;
}
