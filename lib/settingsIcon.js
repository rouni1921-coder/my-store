// شكل ولون أيقونة الإعدادات، تفضيل محفوظ في الهاتف
export const SHAPES = {
  sun: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  gear: "M10 3h4l.5 2.5 2 1.2 2.4-.9 2 3.5-1.9 1.6v2.2l1.9 1.6-2 3.5-2.4-.9-2 1.2L14 21h-4l-.5-2.5-2-1.2-2.4.9-2-3.5L5 13.100v-2.200L3.100 9.300l2-3.500 2.400.9 2-1.2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  hexagon: "M12 3l8 4.5v9L12 21l-8-4.500v-9zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
};
export const COLORS = ["", "#4540d2", "#0284c7", "#047857", "#be123c", "#c2410c"];
export const readIcon = () => { try { return localStorage.getItem("settingsIcon") || "sun|"; } catch { return "sun|"; } };
export function saveIcon(shape, color) {
  try { localStorage.setItem("settingsIcon", shape + "|" + color); } catch {}
  dispatchEvent(new Event("settingsIcon"));
}
export const watchIcon = (done) => { addEventListener("settingsIcon", done); return () => removeEventListener("settingsIcon", done); };
