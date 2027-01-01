"use client";
import OrderForm from "./OrderForm";
import { themeOf } from "../lib/theme";

export default function ProductView({ store, product, extra, page }) {
  return (
    <OrderForm data={store} product={product} extra={extra} page={page}
      theme={themeOf(store.design, page)} back={() => location.assign("/s/" + store.slug)} />
  );
}
