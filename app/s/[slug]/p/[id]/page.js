import Link from "next/link";
import StoreHeader from "../../../../../components/StoreHeader";
import ProductView from "../../../../../components/ProductView";
import { getDocument, getStore } from "../../../../../lib/rest";

export const revalidate = 120;
export const generateStaticParams = async () => [];

const valid = (id) => /^[A-Za-z0-9_-]{1,40}$/.test(id || "");

// صفحة المنتج تقرأ المنتج المطلوب فقط
export default async function ProductPage({ params }) {
  const { slug, id } = await params;
  const store = await getStore(slug);
  if (!store) return <p className="p-10 text-center">المتجر غير متاح</p>;
  const path = `stores/${store.uid}/`;
  const product = valid(id) ? await getDocument(path + "products/" + id) : null;
  if (!product)
    return <p className="p-10 text-center">المنتج غير متوفر. <Link className="underline" href={"/s/" + store.slug}>عرض المتجر</Link></p>;
  const [page, bump] = await Promise.all([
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
