// حذف صور Cloudinary التي لم تعد مستعملة. تحتاج السرين CLOUDINARY_API_KEY و CLOUDINARY_API_SECRET في Cloudflare
const CLOUD = "fg2l6id0";
const WAIT = 2 * 24 * 60 * 60 * 1000;
// صورنا المرفوعة فقط (بلا تحويلات)
const OURS = new RegExp(`^https://res\\.cloudinary\\.com/${CLOUD}/image/upload/(?:v\\d+/)?([A-Za-z0-9_\\-/]{8,120})\\.[a-z0-9]{2,5}$`);
export const publicId = (url) => (typeof url === "string" && url.match(OURS)?.[1]) || null;

async function destroy(env, id) {
  const timestamp = Math.floor(Date.now() / 1000);
  const hash = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(`public_id=${id}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`));
  const signature = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/destroy`, {
    method: "POST",
    body: new URLSearchParams({ public_id: id, timestamp: String(timestamp), api_key: env.CLOUDINARY_API_KEY, signature }),
  });
  const out = await res.json().catch(() => null);
  return res.ok && ["ok", "not found"].includes(out?.result);
}

// قائمة الانتظار: رفع جديد، صورة مستبدلة، منتج مُسح نهائياً. لا نمسح إلا بعد يومين، وإذا لم تبق مستعملة
export async function removeImages(env, now = Date.now()) {
  if (!env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) return;
  const db = env.DB;
  // 18 في كل مرة: حدود الخطة المجانية
  const { results } = await db.prepare(
    `SELECT path, data FROM docs WHERE (col = 'garbage' OR (col >= 'stores/' AND col < 'stores0' AND col LIKE 'stores/%/uploads'))
       AND json_extract(data,'$.at') < ? LIMIT 18`
  ).bind(now - WAIT).all();
  for (const row of results) {
    const id = publicId(JSON.parse(row.data).url);
    if (id) {
      // ما زالت في منتج أو سلة المحذوفات أو تصميم متجر؟ تبقى
      const used = await db.prepare(
        "SELECT 1 AS x FROM docs WHERE col != 'garbage' AND col NOT LIKE 'stores/%/uploads' AND instr(data, ?) > 0 LIMIT 1"
      ).bind(id).first();
      // فشل الحذف: نعيد المحاولة لاحقاً
      if (!used && !(await destroy(env, id).catch(() => false))) continue;
    }
    await db.prepare("DELETE FROM docs WHERE path = ?").bind(row.path).run();
  }
}
