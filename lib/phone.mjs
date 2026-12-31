// رقم جزائري: 10 أرقام تبدأ بـ 05 أو 06 أو 07، بلا أرقام مكررة أو متسلسلة
export function validPhone(phone) {
  if (!/^0[567][0-9]{8}$/.test(phone || "")) return false;
  const tail = phone.slice(2);
  if (/^(\d)\1{7}$/.test(tail)) return false;
  return !"0123456789012".includes(tail) && !"9876543210987".includes(tail);
}
