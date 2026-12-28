// ينشر firestore.rules في Firebase باستعمال المفتاح المحفوظ في أسرار GitHub
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) {
  console.log("::warning::FIREBASE_SERVICE_ACCOUNT غير مضاف، لم تُنشر القواعد");
  process.exit(0);
}
let key;
try {
  key = JSON.parse(raw);
} catch {
  // لا نطبع محتوى المفتاح أبداً
  throw new Error("السر ليس JSON صحيحاً، انسخ الملف كاملاً");
}

// رقم المفتاح ليس سراً، يفيد لمعرفة أي مفتاح مستعمل
console.log("key id:", String(key.private_key_id).slice(0, 8));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({
  iss: key.client_email,
  scope: "https://www.googleapis.com/auth/cloud-platform",
  aud: "https://oauth2.googleapis.com/token",
  iat: now,
  exp: now + 600,
});
const assertion = unsigned + "." + createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");

async function call(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(res.status + " " + (data.error?.message || data.error_description));
  return data;
}

const { access_token } = await call("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
});
const headers = { Authorization: "Bearer " + access_token, "Content-Type": "application/json" };
const project = "projects/my-store-ea178";
const api = "https://firebaserules.googleapis.com/v1/";

const ruleset = await call(api + project + "/rulesets", {
  method: "POST",
  headers,
  body: JSON.stringify({ source: { files: [{ name: "firestore.rules", content: readFileSync("firestore.rules", "utf8") }] } }),
});
await call(api + project + "/releases/cloud.firestore", {
  method: "PATCH",
  headers,
  body: JSON.stringify({ release: { name: project + "/releases/cloud.firestore", rulesetName: ruleset.name } }),
});
console.log("تم نشر القواعد ✅");
