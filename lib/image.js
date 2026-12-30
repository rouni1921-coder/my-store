// تحويل الصورة إلى WebP في الهاتف ثم رفعها إلى Cloudinary (Unsigned Upload)
const CLOUD = "fg2l6id0";
const PRESET = "my_store_preset";

async function toWebp(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, "image/webp", 0.82));
  // بعض المتصفحات لا تدعم WebP فنرفع الملف الأصلي
  return blob?.type === "image/webp" ? blob : file;
}

export async function uploadImage(file) {
  const body = new FormData();
  body.append("file", await toWebp(file));
  body.append("upload_preset", PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message || "رمز " + res.status);
  return data.secure_url;
}

// نسخة بحجم الشاشة للعرض، لتوفير رصيد Cloudinary. الروابط الأخرى تبقى كما هي
export const cdn = (url, width) =>
  url?.startsWith("https://res.cloudinary.com/") ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`) : url;
