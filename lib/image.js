// تصغير الصورة في الهاتف وحفظها داخل Firestore (التخزين المجاني للملفات غير متوفر)
export const MAX_IMAGE = 90000;

export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file);
  for (const [side, quality] of [[800, 0.75], [700, 0.65], [600, 0.55], [480, 0.5], [360, 0.45]]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= MAX_IMAGE) return url;
  }
  throw new Error("الصورة كبيرة جداً");
}
