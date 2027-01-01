// تخصيص شكل المتجر وصفحة الهبوط. كل القيم نصوص بسيطة، وصفحة الهبوط تغلب تصميم المتجر
export const BLOCKS = { image: "الصورة", name: "اسم المنتج", headline: "العنوان", price: "السعر", text: "الوصف", points: "المميزات", note: "نص إضافي", form: "استمارة الطلب" };
export const DEFAULTS = {
  color: "#5b21b6", bgColor: "#f8fafc", cardColor: "#ffffff", textColor: "#0f172a", priceColor: "#6d28d9",
  bgImage: "", bgDim: "30", buttonShape: "round", buttonText: "", badge: "pill", badgeColor: "#dc2626", badgeText: "",
  imageShape: "square", imageSize: "100", columns: "2", order: Object.keys(BLOCKS).join(","),
};
export const THEME_KEYS = Object.keys(DEFAULTS);
export const CHOICES = {
  buttonShape: ["شكل الزر", [["pill", "بيضاوي"], ["round", "مدور"], ["square", "مربع"]]],
  badge: ["شكل التخفيض", [["pill", "شريط"], ["circle", "دائرة"], ["star", "نجمة"], ["ribbon", "راية"], ["none", "بدون"]]],
  imageShape: ["شكل الصورة", [["square", "مربعة"], ["portrait", "طولية"], ["wide", "عرضية"], ["circle", "دائرية"], ["original", "أصلية"]]],
  imageSize: ["حجم الصورة", [["60", "صغيرة"], ["80", "متوسطة"], ["100", "كاملة"]]],
};
const isColor = (v) => /^#[0-9a-f]{6}$/i.test(v);

export function themeOf(...layers) {
  const t = { ...DEFAULTS };
  for (const layer of layers)
    for (const k of THEME_KEYS) {
      const v = layer?.[k];
      if (typeof v !== "string" || !v) continue;
      if (k.endsWith("olor") && !isColor(v)) continue;
      t[k] = v;
    }
  const known = t.order.split(",").filter((k) => BLOCKS[k]);
  t.order = [...new Set([...known, ...Object.keys(BLOCKS)])].join(",");
  return t;
}
