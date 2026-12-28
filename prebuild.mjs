import { writeFileSync, mkdirSync } from "node:fs";

// رقم جديد مع كل نشر، يستعمله إشعار التحديث
const v = String(Date.now());
mkdirSync("public", { recursive: true });
writeFileSync("public/version.json", JSON.stringify({ v }));
writeFileSync("lib/version.js", `export const VERSION = "${v}";\n`);
