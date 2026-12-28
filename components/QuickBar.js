"use client";

export default function QuickBar({ slug, go }) {
  async function install() {
    const event = window.installEvent;
    if (!event) return alert("من قائمة المتصفح ⋮ اختر: إضافة إلى الشاشة الرئيسية");
    window.installEvent = null;
    await event.prompt();
  }
  const style = "btn2 shrink-0 text-sm";
  return (
    <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 p-2">
      <button className={style} onClick={() => go("products")}>➕ إضافة منتج</button>
      <button className={style} onClick={() => go("orders")}>🧾 الطلبات</button>
      <button className={style} onClick={() => go("couriers")}>🔑 شركات التوصيل</button>
      <a className={style} href={"/s/" + slug} target="_blank">🛍️ رابط متجري</a>
      <button className={style} onClick={install}>📲 تثبيت التطبيق</button>
    </div>
  );
}
