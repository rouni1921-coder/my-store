"use client";
import { useEffect, useState } from "react";
import StoreHeader from "./StoreHeader";
import StoreProducts from "./StoreProducts";
import { Background, Countdown, SalesPopup, Trust, WhatsApp, fontClass } from "./StoreLook";
import { radiusOf, shopClass, themeOf } from "../lib/theme";
import ProductView from "./ProductView";

const Note = ({ children }) => <p className="p-10 text-center">{children}</p>;

export default function StoreApp() {
  const [state, setState] = useState(null);

  useEffect(() => {
    const [, , slug, , id] = location.pathname.split("/");
    // الروابط القديمة ?p=
    const old = new URLSearchParams(location.search).get("p");
    if (!id && old && /^[A-Za-z0-9_-]+$/.test(old)) return location.replace("/s/" + slug + "/p/" + old);
    fetch("/api/store?" + new URLSearchParams({ slug: slug || "", ...(id && { id }) }))
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(({ data }) => {
        setState({ data, id });
        if (data) document.title = data.product ? `${data.product.name} | ${data.store.name}` : data.store.name;
      })
      .catch(() => setState({ failed: true }));
  }, []);

  if (!state) return <Note>جارٍ التحميل...</Note>;
  if (state.failed) return <Note>تعذر التحميل. <button className="underline" onClick={() => location.reload()}>حاول من جديد</button></Note>;
  const { data, id } = state;
  if (!data) return <Note>المتجر غير متاح</Note>;
  const { store } = data;
  if (id && !data.product) return <Note>المنتج غير متوفر. <a className="underline" href={"/s/" + store.slug}>عرض المتجر</a></Note>;
  const theme = themeOf(store.design);
  // صفحة الهبوط بلا رأس المتجر حتى لا يتشتت الزبون
  const landing = !!(id && data.page?.gallery);
  return (
    <main className={`sf mx-auto max-w-4xl p-4 pb-28 ${landing ? "pt-0" : ""} ${shopClass(theme)} ${fontClass(theme)}`} style={{ color: theme.textColor, "--sf-r": radiusOf(theme) }}>
      <Background t={theme} />
      {!landing && (
        <>
          <StoreHeader store={store} theme={theme} />
          <Countdown t={theme} />
          <Trust t={theme} />
        </>
      )}
      {id
        ? <ProductView store={store} product={data.product} page={data.page} extra={data.extra} />
        : <StoreProducts store={store} first={data.products} />}
      <WhatsApp t={theme} raised={!!id} />
      {theme.salesPopup === "1" && <SalesPopup sales={store.sales} />}
    </main>
  );
}
