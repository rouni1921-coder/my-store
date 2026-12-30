// تفضيلات القائمة الجانبية، محفوظة في الهاتف نفسه
const KEY = "drawer";
export const drawerDefaults = { side: "right", handle: "half", color: "#0b6b63", size: "medium", y: 45, barColor: "#142326", barPos: null };
// [لون الشريط، لون التوهج]
export const barColors = [["#142326", "#c9f267"], ["#0b6b63", "#8ff5e4"], ["#3d2e8c", "#c4b5fd"], ["#1e2a5a", "#93c5fd"], ["#8f2d1d", "#ffc2b4"], ["#831843", "#f9a8d4"]];
export function readDrawer() {
  try {
    const lang = localStorage.getItem("lang");
    const side = lang === "en" || lang === "fr" ? "left" : "right";
    return { ...drawerDefaults, side, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return drawerDefaults;
  }
}
export function saveDrawer(value) {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch {}
  dispatchEvent(new CustomEvent("drawer", { detail: value }));
}
