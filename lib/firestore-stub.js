// بديل فارغ لمكتبة Firestore في نسخة Cloudflare (تستعمل D1).
// المكتبة الأصلية تولد كوداً من نصوص، وهذا ممنوع في Workers ويعطي خطأ 500.
const off = () => { throw new Error("Firestore غير مستعمل في هذه النسخة"); };
export const getFirestore = () => null;
export {
  off as collection, off as doc, off as documentId, off as where, off as orderBy, off as limit, off as startAfter,
  off as query, off as serverTimestamp, off as deleteField, off as getDoc, off as getDocs, off as getCountFromServer,
  off as writeBatch, off as runTransaction, off as setDoc, off as updateDoc, off as deleteDoc, off as addDoc,
};
