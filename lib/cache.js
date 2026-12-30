// نسخة مؤقتة لعرض الشاشة فوراً ثم تحديثها من السيرفر. البيانات الأصلية تبقى في القاعدة.
// persist = false: تبقى في الذاكرة فقط وتختفي عند إغلاق التطبيق
const memory = new Map();
const PREFIX = "c1:";

export function readCache(key) {
  if (memory.has(key)) return memory.get(key);
  try {
    const value = JSON.parse(localStorage.getItem(PREFIX + key));
    return value ?? null;
  } catch {
    return null;
  }
}
export function writeCache(key, value, persist = true) {
  memory.set(key, value);
  if (persist) try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch {}
}
export function clearCache() {
  memory.clear();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

// الأوقات تُحفظ أرقاماً
export const packOrder = ({ createdAt, ...o }) => ({ ...o, at: createdAt?.toMillis?.() || 0 });
export const unpackOrder = ({ at, ...o }) => ({ ...o, ...(at && { createdAt: { toDate: () => new Date(at), toMillis: () => at } }) });
