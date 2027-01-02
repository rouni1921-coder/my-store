// صور الإشهار في صفحة الهبوط: سطر لكل صورة "الرابط#العرضxالطول"
export const parseGallery = (text) => String(text || "").split("\n").filter(Boolean).map((line) => {
  const [url, size = ""] = line.split("#");
  const [w, h] = size.split("x").map(Number);
  return { line, url, w: w || undefined, h: h || undefined };
});
export const GALLERY_LINE = /^https:\/\/res\.cloudinary\.com\/fg2l6id0\/image\/upload\/[^\s#"'<>]{1,200}(#\d{1,5}x\d{1,5})?$/;
