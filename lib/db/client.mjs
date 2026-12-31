// عنوان الزبون. cf-connecting-ip يضعه Cloudflare ولا يمكن تزويره في الطلب المباشر
const PROXY = "2a06:98c0:3600::103"; // عنوان أي Worker وسيط (نطاق الصديق)
const first = (v) => (v || "").split(",")[0].trim();

export function clientIp(request) {
  const h = request.headers;
  let ip = first(h.get("cf-connecting-ip"));
  // عبر الوسيط: x-client-ip يضيفه الوسيط. وعبر Vercel: العنوان الأصلي في x-forwarded-for
  if (ip === PROXY) ip = first(h.get("x-client-ip")) || first(h.get("x-forwarded-for"));
  else if (h.get("x-vercel-id")) ip = first(h.get("x-forwarded-for"));
  return ip === PROXY ? "" : ip;
}

// بصمة تقريبية للجهاز (لا نخزن العنوان نفسه). مع نوع المتصفح لأن شبكات الهاتف تتشارك العنوان
export async function ipHashOf(request) {
  const ip = clientIp(request);
  if (!ip) return "";
  const data = new TextEncoder().encode(ip + "|" + (request.headers.get("user-agent") || ""));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
