// سلة المحذوفات: الحذف ينقل العنصر إلى stores/{uid}/trash لمدة 3 أيام
import { doc, getDoc, serverTimestamp, writeBatch } from "./data";
import { db } from "./firebase";

export const TRASH_MS = 3 * 24 * 60 * 60 * 1000;

export async function moveToTrash(uid, kind, id) {
  const ref = doc(db, "stores", uid, kind, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const item = { ...snap.data() };
  // الأوقات تُحفظ أرقاماً كما هي في القاعدة
  for (const k of ["createdAt", "updatedAt"]) if (item[k]?.toMillis) item[k] = item[k].toMillis();
  const batch = writeBatch(db);
  batch.set(doc(db, "stores", uid, "trash", `${kind}_${id}`), { kind, ref: id, item, deletedAt: serverTimestamp() });
  batch.delete(ref);
  await batch.commit();
}

export async function restoreFromTrash(uid, entry) {
  if (Date.now() - entry.deletedAt >= TRASH_MS) throw new Error("انتهت مهلة 3 أيام");
  const ref = doc(db, "stores", uid, entry.kind, entry.ref);
  if ((await getDoc(ref)).exists()) throw new Error("يوجد عنصر جديد بنفس الاسم أو الرقم");
  const batch = writeBatch(db);
  batch.set(ref, entry.item);
  batch.delete(doc(db, "stores", uid, "trash", entry.id));
  await batch.commit();
}
