// كل بيانات صفحة المتجر في طلب واحد (حتى لا نستهلك حصة الطلبات)
// النتيجة نص JSON جاهز
import { get, readDocs, rows } from "./core.mjs";

const valid = (id) => /^[A-Za-z0-9_-]{1,40}$/.test(id || "");

export async function storePage(db, slug, id) {
  slug = String(slug || "").toLowerCase();
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return "null";
  const read = (path) => get(db, null, path);
  const owner = await read("slugs/" + slug);
  if (!owner) return "null";
  const path = "stores/" + owner.uid;
  // قراءة واحدة للوثائق العامة الأربع
  const [info, rates, design, pixels] = await readDocs(db,
    [path, path + "/config/rates", path + "/config/design", path + "/config/pixels"]);
  if (!info || info.active === false) return "null";
  const store = {
    uid: owner.uid, slug, name: info.name, design: design || {}, pixels: pixels || {},
    rates: { home: rates?.home || {}, desk: rates?.desk || {} },
  };
  if (!id) {
    // نضيف id إلى نص كل منتج دون فكه (المنتج لا يحمل حقل id)
    const found = await rows(db, null, path + "/products", { limit: 20 });
    const products = found.map((r) => `{"id":${JSON.stringify(r.id)},${r.raw.slice(1)}`).join(",");
    return `{"store":${JSON.stringify(store)},"products":[${products}]}`;
  }
  const data = valid(id) ? await read(path + "/products/" + id) : null;
  if (!data) return JSON.stringify({ store, product: null });
  const [page, bump] = await Promise.all([
    read(path + "/pages/" + id),
    valid(data.bump) ? read(path + "/products/" + data.bump) : null,
  ]);
  return JSON.stringify({ store, product: { ...data, id }, page, extra: bump?.type === data.type ? bump : null });
}
