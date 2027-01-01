// منطقة التحديثات: كل خاصية جديدة تُضاف هنا مخفية (released: false).
// تظهر للمدير العام تلقائياً (ويمكنه إيقافها)، ولا تصل للتجار إلا بعد جعلها released: true.
export const FEATURES = [
  { id: "home2", title: "التصميم الجديد للوحة الهاتف", note: "رئيسية جديدة، شريط سفلي، وزر زجاجي على الحافة.", date: "2027-01-01", released: false },
];

export function readPreview() {
  try { return JSON.parse(localStorage.getItem("preview")) || {}; } catch { return {}; }
}
export function savePreview(value) {
  try { localStorage.setItem("preview", JSON.stringify(value)); } catch {}
}
export const featureOn = (id, admin, preview) =>
  !!FEATURES.find((f) => f.id === id)?.released || (admin && preview[id] !== false);
