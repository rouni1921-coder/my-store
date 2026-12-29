import StoreHeader from "../../../components/StoreHeader";
import StoreProducts from "../../../components/StoreProducts";
import { getStore as getStoreFS, listDocuments } from "../../../lib/rest";
import { getStore, listProducts, hasDB } from "../../../lib/store-d1";

export const revalidate = 120;
export const generateStaticParams = async () => [];

export default async function Storefront({ params }) {
  const { slug } = await params;
  // على Cloudflare تُقرأ البيانات من D1، وعلى Vercel من Firestore كما هي
  const env = typeof process !== "undefined" ? process.env : {};
  const store = hasDB(env) ? await getStore(env, slug) : await getStoreFS(slug);
  if (!store) return <p className="p-10 text-center">المتجر غير متاح</p>;
  const products = hasDB(env) ? await listProducts(env, store.uid) : await listDocuments(`stores/${store.uid}/products`, 20);
  return (
    <main className="mx-auto max-w-4xl p-4">
      <StoreHeader store={store} />
      <StoreProducts store={store} first={products} />
    </main>
  );
}
