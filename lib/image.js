// ضغط الصورة في الهاتف إلى أقل من 50 كيلوبايت ثم رفعها إلى Cloudinary (Unsigned Upload)
const CLOUD = "fg2l6id0";
const PRESET = "my_store_preset";
export const MAX_BYTES = 50 * 1000;
// أقل جودة مقبولة: تحتها يظهر التشويش، فنصغر الأبعاد قليلاً بدل ذلك
const MIN_Q = 0.5, MAX_Q = 0.95;

export async function compress(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const encode = (type, q) => new Promise((done) => canvas.toBlob(done, type, q));
  // الأبعاد الأصلية أولاً (4096 أقصى ما تتحمله الهواتف)
  let scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
  let type = "image/webp";
  for (;;) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.imageSmoothingQuality = "high";
    // بعض المتصفحات لا تدعم WebP فنستعمل JPEG بخلفية بيضاء
    if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let low = await encode(type, MIN_Q);
    if (low.type !== type) { type = "image/jpeg"; continue; }
    if (low.size < MAX_BYTES) {
      // أعلى جودة تبقى تحت الحد
      let min = MIN_Q, max = MAX_Q;
      for (let i = 0; i < 6; i++) {
        const q = (min + max) / 2;
        const blob = await encode(type, q);
        if (blob.size < MAX_BYTES) { low = blob; min = q; } else max = q;
      }
      return low;
    }
    // خطوات صغيرة حتى لا نصغر أكثر من اللازم
    scale *= Math.max(0.85, Math.min(0.95, Math.sqrt(MAX_BYTES / low.size)));
  }
}

export async function uploadImage(file) {
  const body = new FormData();
  body.append("file", await compress(file));
  body.append("upload_preset", PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || "رمز " + res.status);
  return data.secure_url;
}

// نسخة بحجم الشاشة للعرض، لتوفير رصيد Cloudinary. الروابط الأخرى تبقى كما هي
export const cdn = (url, width) =>
  url?.startsWith("https://res.cloudinary.com/") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
