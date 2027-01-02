// تشفير مفاتيح التاجر (التوصيل والإعلانات) داخل القاعدة. السر DATA_KEY في Cloudflare
const PREFIX = "enc1:";
const FIELDS = new Set(["id", "token", "fbToken", "ttToken"]);
export const isSecret = (path) => /^stores\/[^/]+\/private\/(couriers|capi|telegram)$/.test(path);

let secret = "", cached;
export const setKey = (value) => { if (value && value !== secret) { secret = value; cached = undefined; } };
const key = () => (cached ||= crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))
  .then((raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"])));
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function encrypt(text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(text)));
  return PREFIX + b64(iv) + ":" + b64(out);
}
async function decrypt(value) {
  const [iv, data] = value.slice(PREFIX.length).split(":");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(iv) }, await key(), bytes(data)));
}
async function walk(value, change, name) {
  if (typeof value === "string") return change(value, name);
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k] = await walk(v, change, k);
  return out;
}
export const seal = (data) => (secret ? walk(data, (v, k) => (FIELDS.has(k) && v && !v.startsWith(PREFIX) ? encrypt(v) : v)) : data);
// قيمة لا تُفك (السر تغير) تصبح فارغة، فيعيد التاجر إدخالها
export const open = (data) => walk(data, (v) => (v.startsWith(PREFIX) ? decrypt(v).catch(() => "") : v));
