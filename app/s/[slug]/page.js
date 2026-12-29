import StoreHeader from "../../../components/StoreHeader";
import StoreProducts from "../../../components/StoreProducts";
import { getStore, listDocuments } from "../../../lib/rest";

export const revalidate = 120;
export const generateStaticParams = async () => [];

export default async function Storefront({ params }) {
  const { slug } = await params;
  const store = await getStore(slug);
  if (!store) return <p className="p-10 text-center">المتجر غير متاح</p>;
  const products = await listDocuments(`stores/${store.uid}/products`, 20);
  return (
    <main className="mx-auto max-w-4xl p-4">
      <StoreHeader store={store} />
      <StoreProducts store={store} first={products} />
    </main>
  );
}
