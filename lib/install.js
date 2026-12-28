export async function installApp() {
  const event = window.installEvent;
  if (!event) return alert("من قائمة المتصفح ⋮ اختر: إضافة إلى الشاشة الرئيسية");
  window.installEvent = null;
  await event.prompt();
}
