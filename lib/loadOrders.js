import { collection, getDocs, limit, orderBy, query, startAfter } from "./data";
import { db } from "./firebase";

// كل الطلبيات منذ تاريخ معين، على دفعات من 500 (حتى 5000)
export async function ordersSince(uid, from) {
  const all = [];
  let after;
  for (let page = 0; page < 10; page++) {
    const snap = await getDocs(query(collection(db, "stores", uid, "orders"), orderBy("createdAt", "desc"),
      ...(after === undefined ? [] : [startAfter(after)]), limit(500)));
    const rows = snap.docs.map((d) => {
      const o = d.data();
      return { ...o, id: d.id, at: o.createdAt?.toMillis?.() || 0, createdAt: o.createdAt };
    });
    all.push(...rows);
    if (rows.length < 500 || rows.at(-1).at < from) return { orders: all, complete: true };
    after = rows.at(-1).at;
  }
  return { orders: all, complete: false };
}
