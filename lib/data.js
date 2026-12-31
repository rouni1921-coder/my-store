// واجهة البيانات: D1 على Cloudflare. لا تستورد Firebase، حتى تبقى صفحات الزبائن خفيفة
let auth; // يسجلها lib/firebase في صفحات التاجر فقط
export const setAuth = (a) => { auth = a; };
export const db = null;

// معرف عشوائي لهذا الجهاز، للحماية من الطلبات الوهمية
function deviceId() {
  try {
    let id = localStorage.getItem("device");
    if (!id) localStorage.setItem("device", (id = newId()));
    return id;
  } catch {
    return "";
  }
}

// معرفات الإعلان من هذا المتصفح، تُرسل مع الحفظ حتى يطابق السيرفر الشراء بالإعلان
function adInfo() {
  try {
    const cookie = (n) => document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)"))?.[1];
    const q = new URLSearchParams(location.search);
    const click = (k) => q.get(k) || sessionStorage.getItem(k) || "";
    const fbclid = click("fbclid");
    return {
      url: location.origin + location.pathname, fbp: cookie("_fbp"), ttp: cookie("_ttp"), ttclid: click("ttclid"),
      fbc: cookie("_fbc") || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : ""),
    };
  } catch {
    return undefined;
  }
}

async function call(body) {
  if (body.op === "commit") body = { ...body, dev: deviceId(), track: adInfo() };
  await auth?.authStateReady();
  const token = await auth?.currentUser?.getIdToken();
  const res = await fetch("/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
    body: JSON.stringify(body),
  }).catch(() => null);
  const out = await res?.json().catch(() => null);
  if (!res?.ok) throw Object.assign(new Error(out?.error || "unavailable"), { code: out?.error || "unavailable" });
  return out;
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
// الأوقات مخزنة أرقاماً، ونعيدها بنفس شكل Firestore
function revive(data) {
  if (!data) return data;
  const out = { ...data };
  for (const k of ["createdAt", "updatedAt"]) {
    const t = out[k];
    if (typeof t === "number") out[k] = { toDate: () => new Date(t), toMillis: () => t };
  }
  return out;
}
const snapshot = (id, data) => ({ id, exists: () => data != null, data: () => revive(data) ?? undefined });

const d1 = {
  collection: (_db, ...parts) => ({ path: parts.join("/") }),
  doc: (base, ...parts) => {
    const path = [base?.path, ...(parts.length ? parts : [newId()])].filter(Boolean).join("/");
    return { path, id: path.split("/").pop() };
  },
  documentId: () => "__name__",
  where: (f, op, v) => ({ where: [f, op, v] }),
  orderBy: (f, dir) => ({ order: [f, dir || "asc"] }),
  limit: (n) => ({ limit: n }),
  startAfter: (v, id) => ({ after: id === undefined ? v : [v, id] }),
  query: (col, ...parts) => ({
    path: col.path,
    q: parts.reduce((q, p) => (p.where ? { ...q, where: [...(q.where || []), p.where] } : { ...q, ...p }), col.q || {}),
  }),
  serverTimestamp: () => ({ __ts: true }),
  deleteField: () => ({ __del: true }),
  getDoc: async (ref) => snapshot(ref.id, (await call({ op: "get", path: ref.path })).data),
  getDocs: async (ref) => ({ docs: (await call({ op: "list", path: ref.path, q: ref.q })).docs.map((d) => snapshot(d.id, d.data)) }),
  getCountFromServer: async (ref) => {
    const n = (await call({ op: "count", path: ref.path, q: ref.q })).count;
    return { data: () => ({ count: n }) };
  },
  writeBatch: () => {
    const writes = [];
    return {
      set: (ref, data) => writes.push({ type: "set", path: ref.path, data }),
      update: (ref, data) => writes.push({ type: "update", path: ref.path, data }),
      delete: (ref) => writes.push({ type: "delete", path: ref.path }),
      commit: () => call({ op: "commit", writes }),
    };
  },
  runTransaction: async (_db, fn) => {
    const batch = d1.writeBatch();
    await fn({ get: d1.getDoc, set: batch.set, update: batch.update, delete: batch.delete });
    await batch.commit();
  },
};
const one = (type) => (ref, data) => call({ op: "commit", writes: [{ type, path: ref.path, data }] });
d1.setDoc = one("set");
d1.updateDoc = one("update");
d1.deleteDoc = one("delete");
d1.addDoc = async (col, data) => { const ref = d1.doc(col); await d1.setDoc(ref, data); return ref; };

export const {
  collection, doc, documentId, where, orderBy, limit, startAfter, query, serverTimestamp, deleteField,
  getDoc, getDocs, getCountFromServer, writeBatch, runTransaction, setDoc, updateDoc, deleteDoc, addDoc,
} = d1;
// دمج الحقول المعدلة فقط
export const mergeDoc = one("merge");
// إنشاء بلا مسح الموجود
export const createDoc = one("create");
export const soldItems = async (uid) => (await call({ op: "sold", path: `stores/${uid}/orders` })).rows;
