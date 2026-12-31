// حساب سعر الطلبية: نفس القواعد في المتصفح والسيرفر
export const offerFor = (offers, qty) => (offers || []).find((o) => o.qty === qty) || null;
// ثمن المنتج قبل القسيمة: سعر العرض إذا وُجد لهذه الكمية
export const subtotalOf = (unit, offers, qty) => offerFor(offers, qty)?.price ?? unit * qty;
export function discountOf(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.amount > 0) return Math.min(coupon.amount, subtotal);
  return Math.floor((subtotal * coupon.percent) / 100);
}
export const variantText = (o) => [o.color, o.size].filter(Boolean).join(" / ");
