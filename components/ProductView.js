"use client";
import OrderForm from "./OrderForm";

export default function ProductView({ store, product, extra, page }) {
  return (
    <OrderForm data={store} product={product} extra={extra} page={page}
      color={store.design.color || "#5b21b6"} back={() => location.assign("/s/" + store.slug)} />
  );
}
