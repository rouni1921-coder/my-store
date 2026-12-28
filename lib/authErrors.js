const messages = {
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "مفتاح Firebase في المنصة غير صالح، تواصل مع الإدارة",
  "auth/email-already-in-use": "هذا البريد مسجل من قبل، ادخل من صفحة الدخول",
  "auth/invalid-email": "البريد غير صحيح",
  "auth/weak-password": "كلمة السر قصيرة (6 أحرف على الأقل)",
  "auth/password-does-not-meet-requirements": "كلمة السر ضعيفة، استعمل حروفاً وأرقاماً",
  "auth/invalid-credential": "البريد أو كلمة السر خطأ",
  "auth/user-not-found": "البريد أو كلمة السر خطأ",
  "auth/wrong-password": "البريد أو كلمة السر خطأ",
  "auth/user-disabled": "هذا الحساب موقوف",
  "auth/too-many-requests": "محاولات كثيرة، انتظر قليلاً ثم أعد",
  "auth/network-request-failed": "تعذر الاتصال، تأكد من الإنترنت",
  "auth/operation-not-allowed": "التسجيل بالبريد غير مفعل في Firebase",
  "auth/configuration-not-found": "خدمة تسجيل الدخول غير مفعلة في Firebase",
  "auth/unauthorized-domain": "هذا الرابط غير مسموح به في Firebase",
};

// رمز الخطأ يبقى ظاهراً ليسهل التشخيص
export const authError = (err) => (messages[err.code] || "وقع خطأ") + " (" + (err.code || err.message) + ")";
