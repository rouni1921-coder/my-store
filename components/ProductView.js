"use client";
import { useRouter } from "next/navigation";
import OrderForm from "./OrderForm";

export default function ProductView({ store, product, extra, page }) {
  const router = useRouter();
  return (
    <OrderForm data={store} product={product} extra={extra} page={page}
      color={store.design.color || "#5b21b6"} back={() => router.push("/s/" + store.slug)} />
  );
}
