// ضغط الصورة في الهاتف ثم رفعها إلى Cloudinary (Unsigned Upload). الجودة أولاً
const CLOUD = "fg2l6id0";
const PRESET = "my_store_preset";
// [الحجم المستهدف، أقصى حجم]: صور المنتجات 40 وترتفع حتى 90 إن لزم، والخلفيات 150
export const LIMITS = { product: [40 * 1000, 90 * 1000], background: [150 * 1000, 150 * 1000], gallery: [110 * 1000, 180 * 1000] };
// تحت هذه الجودة تظهر الصورة مشوشة
const GOOD_Q = 0.75, MAX_Q = 0.95;

export async function compress(file, kind = "product") {
  const bitmap = await createImageBitmap(file);
  // الصورة الطويلة جداً تأخذ حجماً أكبر حتى تبقى الكتابة واضحة
  const tall = kind === "gallery" ? Math.min(4, Math.max(1, bitmap.height / bitmap.width / 1.5)) : 1;
  const [target, max] = LIMITS[kind].map((n) => n * tall);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const encode = (type, q) => new Promise((done) => canvas.toBlob(done, type, q));
  // الأبعاد الأصلية أولاً (4096 أقصى ما تتحمله الهواتف)
  let scale = kind === "gallery"
    ? Math.min(1, 1080 / bitmap.width, 8000 / bitmap.height)
    : Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
  let type = "image/webp";
  for (;;) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    ctx.imageSmoothingQuality = "high";
    // بعض المتصفحات لا تدعم WebP فنستعمل JPEG بخلفية بيضاء
    if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let best = await encode(type, GOOD_Q);
    if (best.type !== type) { type = "image/jpeg"; continue; }
    if (best.size <= target) {
      // أعلى جودة تبقى تحت الحجم المستهدف
      let min = GOOD_Q, high = MAX_Q;
      for (let i = 0; i < 5; i++) {
        const q = (min + high) / 2;
        const blob = await encode(type, q);
        if (blob.size <= target) { best = blob; min = q; } else high = q;
      }
      return best;
    }
    if (best.size <= max) return best;
    // خطوات صغيرة حتى لا نصغر أكثر من اللازم
    scale *= Math.max(0.85, Math.min(0.95, Math.sqrt(max / best.size)));
  }
}

export async function uploadImage(file, kind) {
  const body = new FormData();
  body.append("file", await compress(file, kind));
  body.append("upload_preset", PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || "رمز " + res.status);
  // نحفظ المقاس مع صور الإشهار حتى لا تقفز الصفحة أثناء التحميل
  return kind === "gallery" ? `${data.secure_url}#${data.width}x${data.height}` : data.secure_url;
}

// نسخة بحجم الشاشة للعرض، لتوفير رصيد Cloudinary. الروابط الأخرى تبقى كما هي
export const cdn = (url, width) =>
  url?.startsWith("https://res.cloudinary.com/") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
