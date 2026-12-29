// نسخ بيانات المتاجر من Firestore إلى D1 (تشغيل يدوي: node d1/migrate.mjs)
// يحتاج متغير البيئة FIREBASE_SERVICE_ACCOUNT. لا يكتب فوق وثيقة موجودة في D1
// إلا مع OVERWRITE=true (قبل التحويل فقط: بعده تصبح D1 هي الأصل).
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) throw new Error("أضف متغير البيئة FIREBASE_SERVICE_ACCOUNT أولاً");
const key = JSON.parse(raw);

async function accessToken() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({
    iss: key.client_email, scope: "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/cloud-platform",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600,
  });
  const assertion = unsigned + "." + createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || res.status);
  return data.access_token;
}

const PROJECT = "my-store-ea178";
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const token = await accessToken();
const fsHeaders = { Authorization: "Bearer " + token };

// قراءة وثيقة Firestore وتحويلها إلى كائن عادي
function decode(v) {
  if (v === null || v === undefined) return null;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]));
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
  return Object.values(v)[0];
}
function docFields(d) {
  const f = d.fields || {};
  const out = {};
  for (const [k, v] of Object.entries(f)) out[k] = decode(v);
  return out;
}
async function list(col) {
  const out = [];
  let page = "";
  do {
    const res = await fetch(`${FS}/${col}?pageSize=300${page && "&pageToken=" + page}`, { headers: fsHeaders });
    if (!res.ok) throw new Error("Firestore " + res.status + " عند قراءة " + col);
    const data = await res.json();
    out.push(...(data.documents || []).map((d) => ({ id: d.name.split("/").pop(), fields: docFields(d) })));
    page = data.nextPageToken || "";
  } while (page);
  return out;
}

// D1 REST API
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const DBID = process.env.CLOUDFLARE_D1_ID;
const CFTOKEN = process.env.CLOUDFLARE_API_TOKEN;
if (!ACCOUNT || !DBID || !CFTOKEN) throw new Error("أضف CLOUDFLARE_ACCOUNT_ID و CLOUDFLARE_D1_ID و CLOUDFLARE_API_TOKEN");

async function copy(col) {
  const docs = await list(col);
  for (const { id, fields } of docs) {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DBID}/query`, {
      method: "POST",
      headers: { Authorization: "Bearer " + CFTOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ sql: `INSERT OR ${process.env.OVERWRITE === "true" ? "REPLACE" : "IGNORE"} INTO docs (path, col, data) VALUES (?, ?, ?)`, params: [col + "/" + id, col, JSON.stringify(fields)] }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error("D1: " + JSON.stringify(data.errors || res.status));
  }
  // الأعداد فقط في السجل (المستودع عام)
  return docs;
}

const totals = {};
const run = async (col, name = col) => {
  const docs = await copy(col);
  totals[name] = (totals[name] || 0) + docs.length;
  return docs;
};
await run("platform");
await run("slugs");
await run("payments");
for (const { id } of await run("stores")) {
  for (const sub of ["products", "pages", "coupons", "orders", "carts", "config", "private"]) await run(`stores/${id}/${sub}`, sub);
}
console.log("تم النسخ ✅", JSON.stringify(totals));
