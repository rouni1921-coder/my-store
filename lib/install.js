export const APK_URL = "https://github.com/rouni1921-coder/my-store/releases/latest/download/HomezEzyLife.apk";

export async function installApp() {
  if (navigator.userAgent.includes("RouniApp")) return alert("التطبيق مثبت عندك ✅");
  const event = window.installEvent;
  if (event) {
    window.installEvent = null;
    return event.prompt();
  }
  if (/Android/i.test(navigator.userAgent)) location.href = APK_URL;
  else alert("من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية");
}
