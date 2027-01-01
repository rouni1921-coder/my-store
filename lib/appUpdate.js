// إصدارات تطبيق أندرويد من GitHub. الوسم: app-N أو homez-N، و N هو رقم النسخة
const REPO = "rouni1921-coder/my-store";

export function parseTag(tag) {
  const m = /^(app|homez)-(\d+)$/.exec(tag || "");
  return m && { tag: m[0], flavor: m[1], number: Number(m[2]) };
}

export const newest = (tags, flavor) => tags.map(parseTag).filter((r) => r?.flavor === flavor)
  .reduce((a, b) => (!a || b.number > a.number ? b : a), null);

export const downloadUrl = (r) =>
  `https://github.com/${REPO}/releases/download/${r.tag}/${r.flavor === "homez" ? "homez.apk" : "HomezEzyLife.apk"}`;

// ما يخبرنا به التطبيق المثبت (النسخ القديمة والمتصفح لا تخبرنا بشيء)
export const installed = () => parseTag(window.RouniNative?.info?.());

export async function latest(flavor) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=50`);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const found = newest((await res.json()).filter((r) => r.assets?.length).map((r) => r.tag_name), flavor);
  if (!found) throw new Error("no release");
  return found;
}
