// قراءة البيانات العامة من الخادم مع تخزين مؤقت دقيقتين (تُستعمل في صفحات المتجر)
import { firebaseConfig } from "./config";
import { getDB, useD1 } from "./db/env";
import { readDoc, list } from "./db/core.mjs";

const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/`;

function decode(value) {
  if ("integerValue" in value) return Number(value.integerValue);
  if ("mapValue" in value) return fields(value.mapValue.fields);
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decode);
  return Object.values(value)[0];
}
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));
const toDoc = (d) => ({ ...fields(d.fields), id: d.name.split("/").pop() });

async function get(path, query = "") {
  const res = await fetch(`${base}${path}?key=${firebaseConfig.apiKey}${query}`, { next: { revalidate: 120 } });
  if (res.status === 404) return null;
  // رمي الخطأ يُبقي آخر نسخة محفوظة من الصفحة
  if (!res.ok) throw new Error("Firestore " + res.status);
  return res.json();
}

// على Vercel لا يوجد ربط مباشر بـ D1، فنقرأ البيانات العامة عبر واجهة Cloudflare
async function remote(body) {
  const res = await fetch(process.env.D1_REMOTE + "/api/db", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    next: { revalidate: 120 },
  });
  if (!res.ok) throw new Error("D1 " + res.status);
  return res.json();
}

export async function getDocument(path) {
  if (process.env.D1_REMOTE) {
    const { data } = await remote({ op: "get", path });
    return data && { ...data, id: path.split("/").pop() };
  }
  if (useD1) {
    const data = await readDoc(await getDB(), path);
    return data && { ...data, id: path.split("/").pop() };
  }
  const d = await get(path);
  return d && toDoc(d);
}

export async function listDocuments(path, size) {
  if (process.env.D1_REMOTE)
    return (await remote({ op: "list", path, q: { limit: size } })).docs.map((d) => ({ ...d.data, id: d.id }));
  if (useD1) return (await list(await getDB(), null, path, { limit: size })).map((d) => ({ ...d.data, id: d.id }));
  const d = await get(path, "&pageSize=" + size);
  return (d?.documents || []).map(toDoc);
}

// المتجر وإعداداته العامة
export async function getStore(slug) {
  slug = slug.toLowerCase();
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) return null;
  const owner = await getDocument("slugs/" + slug);
  if (!owner) return null;
  const path = "stores/" + owner.uid;
  const [store, rates, design, pixels] = await Promise.all([
    getDocument(path),
    getDocument(path + "/config/rates"),
    getDocument(path + "/config/design"),
    getDocument(path + "/config/pixels"),
  ]);
  if (!store || store.active === false) return null;
  return {
    uid: owner.uid,
    slug,
    name: store.name,
    design: design || {},
    pixels: pixels || {},
    rates: { home: rates?.home || {}, desk: rates?.desk || {} },
  };
}
