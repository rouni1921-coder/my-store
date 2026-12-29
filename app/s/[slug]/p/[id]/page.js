import Link from "next/link";
import StoreHeader from "../../../../../components/StoreHeader";
import ProductView from "../../../../../components/ProductView";
import { getDocument, getStore as getStoreFS } from "../../../../../lib/rest";
import { getStore, getProduct, getPage, hasDB } from "../../../../../lib/store-d1";

export const revalidate = 120;
export const generateStaticParams = async () => [];

const valid = (id) => /^[A-Za-z0-9_-]{1,40}$/.test(id || "");

// صفحة المنتج تقرأ المنتج المطلوب فقط
export default async function ProductPage({ params }) {
  const { slug, id } = await params;
  const env = typeof process !== "undefined" ? process.env : {};
  const fromD1 = hasDB(env);
  const store = fromD1 ? await getStore(env, slug) : await getStoreFS(slug);
  if (!store) return <p className="p-10 text-center">المتجر غير متاح</p>;
  const path = `stores/${store.uid}/`;
  const product = fromD1
    ? (valid(id) ? await getProduct(env, store.uid, id) : null)
    : valid(id) ? await getDocument(path + "products/" + id) : null;
  if (!product)
    return <p className="p-10 text-center">المنتج غير متوفر. <Link className="underline" href={"/s/" + store.slug}>عرض المتجر</Link></p>;
  const [page, bump] = fromD1
    ? await Promise.all([getPage(env, store.uid, id), valid(product.bump) ? getProduct(env, store.uid, product.bump) : null])
    : await Promise.all([
        getDocument(path + "pages/" + id),
        valid(product.bump) ? getDocument(path + "products/" + product.bump) : null,
      ]);
  return (
    <main className="mx-auto max-w-4xl p-4">
      <StoreHeader store={store} />
      <ProductView store={store} product={product} page={page} extra={bump?.type === product.type ? bump : null} />
    </main>
  );
}
