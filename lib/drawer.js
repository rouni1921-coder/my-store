// تفضيلات القائمة الجانبية، محفوظة في الهاتف نفسه
const KEY = "drawer";
export const drawerDefaults = { side: "right", handle: "half", color: "#7c3aed", size: "medium", y: 45 };
export function readDrawer() {
  try {
    return { ...drawerDefaults, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return drawerDefaults;
  }
}
export function saveDrawer(value) {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
  dispatchEvent(new CustomEvent("drawer", { detail: value }));
}
