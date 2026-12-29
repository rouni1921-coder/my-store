// قراءة بيانات المتجر من D1 داخل Worker (Cloudflare فقط). Vercel يبقى على Firestore.
// استعلامات محضّرة فقط — لا يوجد أي تداخل نصي مع قيم المستخدم.

export const hasDB = (env) => Boolean(env?.DB);

function storeRow(row) {
  return {
    uid: row.uid,
    slug: row.slug,
    name: row.name,
    design: row.design ? JSON.parse(row.design) : {},
    pixels: row.pixels ? JSON.parse(row.pixels) : {},
    rates: { home: row.rates_home ? JSON.parse(row.rates_home) : {}, desk: row.rates_desk ? JSON.parse(row.rates_desk) : {} },
  };
}

export async function getStore(env, slug) {
  slug = String(slug || "").toLowerCase();
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  const row = await env.DB.prepare(
    `SELECT s.uid, s.slug, s.name, s.active,
            COALESCE(design.data, '{}') AS design,
            COALESCE(pixels.data, '{}') AS pixels,
            COALESCE(rates.data, '{}') AS rates
       FROM stores s
   LEFT JOIN store_config design ON design.uid = s.uid AND design.key = 'design'
   LEFT JOIN store_config pixels ON pixels.uid = s.uid AND pixels.key = 'pixels'
   LEFT JOIN store_config rates  ON rates.uid  = s.uid AND rates.key  = 'rates'
      WHERE s.slug = ?`
  ).bind(slug).first();
  if (!row || row.active === 0) return null;
  const rates = JSON.parse(row.rates || "{}");
  return storeRow({ ...row, rates_home: rates.home || {}, rates_desk: rates.desk || {} });
}

export async function listProducts(env, uid, search = "", size = 20, afterId = "") {
  const clauses = ["uid = ?"];
  const binds = [uid];
  if (search) { clauses.push("name >= ? AND name < ?"); binds.push(search, search + "\uf8ff"); }
  if (afterId) { clauses.push("id > ?"); binds.push(afterId); }
  binds.push(size + 1);
  const { results } = await env.DB.prepare(
    `SELECT id, name, price, sale, description, image, video, type, bump, bump_price AS bumpPrice
       FROM products WHERE ${clauses.join(" AND ")} ORDER BY id LIMIT ?`
  ).bind(...binds).all();
  return results || [];
}

export async function getProduct(env, uid, id) {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id || "")) return null;
  const row = await env.DB.prepare(
    `SELECT id, name, price, sale, description, image, video, type, bump, bump_price AS bumpPrice
       FROM products WHERE uid = ? AND id = ?`
  ).bind(uid, id).first();
  return row || null;
}

export async function getPage(env, uid, productId) {
  const row = await env.DB.prepare(
    `SELECT data FROM pages WHERE uid = ? AND product_id = ?`
  ).bind(uid, productId).first();
  return row ? JSON.parse(row.data || "{}") : null;
}

export async function getCoupon(env, uid, code) {
  if (!/^[A-Z0-9]{3,20}$/.test(code || "")) return null;
  const row = await env.DB.prepare(
    `SELECT percent FROM coupons WHERE uid = ? AND code = ? AND active = 1`
  ).bind(uid, code).first();
  return row ? { percent: row.percent } : null;
}
