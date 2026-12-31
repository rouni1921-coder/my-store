// انتقالات حالة الطلبية المسموحة
export const STATUSES = ["new", "confirmed", "shipping", "delivered", "returned", "cancelled"];
// تعديل التاجر بيده (يشمل تصحيح الخطأ بين مسلّمة ومرتجعة)
export const MANUAL = {
  new: ["confirmed", "shipping", "cancelled"],
  confirmed: ["new", "shipping", "delivered", "returned", "cancelled"],
  shipping: ["confirmed", "delivered", "returned", "cancelled"],
  delivered: ["returned"],
  returned: ["delivered"],
  cancelled: ["new", "confirmed"],
};
// المزامنة مع شركة التوصيل: إلى الأمام فقط. مسلّمة ومرتجعة وملغاة لا تغيرها الشركة
export const SYNC_FROM = {
  shipping: ["new", "confirmed"],
  delivered: ["new", "confirmed", "shipping"],
  returned: ["new", "confirmed", "shipping"],
  cancelled: ["new", "confirmed", "shipping"],
};
export const OPEN = ["new", "confirmed", "shipping"];
