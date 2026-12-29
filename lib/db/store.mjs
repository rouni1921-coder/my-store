// كل بيانات صفحة المتجر في طلب واحد (حتى لا نستهلك حصة الطلبات)
import { get, list } from "./core.mjs";

const valid = (id) => /^[A-Za-z0-9_-]{1,40}$/.test(id || "");

export async function storePage(db, slug, id) {
  slug = String(slug || "").toLowerCase();
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  const read = (path) => get(db, null, path);
  const owner = await read("slugs/" + slug);
  if (!owner) return null;
  const path = "stores/" + owner.uid;
  const [info, rates, design, pixels] = await Promise.all(
    [path, path + "/config/rates", path + "/config/design", path + "/config/pixels"].map(read));
  if (!info || info.active === false) return null;
  const store = {
    uid: owner.uid, slug, name: info.name, design: design || {}, pixels: pixels || {},
    rates: { home: rates?.home || {}, desk: rates?.desk || {} },
  };
  if (!id) {
    const docs = await list(db, null, path + "/products", { limit: 20 });
    return { store, products: docs.map((d) => ({ ...d.data, id: d.id })) };
  }
  const data = valid(id) ? await read(path + "/products/" + id) : null;
  if (!data) return { store, product: null };
  const [page, bump] = await Promise.all([
    read(path + "/pages/" + id),
    valid(data.bump) ? read(path + "/products/" + data.bump) : null,
  ]);
  return { store, product: { ...data, id }, page, extra: bump?.type === data.type ? bump : null };
}
