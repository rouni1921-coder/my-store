"use client";
import { useSyncExternalStore } from "react";
import { SHAPES, readIcon, watchIcon } from "../lib/settingsIcon";
// أيقونات خطية بسيطة
const paths = {
  home: "M4 18a8 8 0 1 1 16 0M12 16l4-5M3 18h18",
  orders: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01",
  carts: "M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01M10 9l5 4M15 9l-5 4",
  products: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
  design: "M12 3a9 9 0 1 0 0 18c2 0 1-2 2-3s7 1 7-4a9 9 0 0 0-9-11zM7.5 11h.01M10 7.5h.01M15 7.5h.01",
  stock: "M4 8h16v12H4zM6 5h12M8 2h8",
  reports: "M6 4h12v17H6zM9 2h6v4H9zM9 17v-4M12 17v-7M15 17v-2",
  business: "M4 9h16v11H4zM6 6h12M8 3h8",
  couriers: "M3 6h11v11H3zM14 10h4l3 3v4h-7M7 19h.01M17 19h.01",
  coupons: "M3 12V4h8l10 10-7 7zM7.5 8h.01",
  pages: "M6 3h9l4 4v14H6zM12 10v7M9 14l3 3 3-3",
  subscription: "M3 6h18v12H3zM3 10h18",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6",
  menu: "M4 7h16M4 12h16M4 17h16",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0",
  share: "M18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.5 10.5l7-3M8.5 13.5l7 3",
  link: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  theme: "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11z",
  house: "M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6",
  bell: "M6 17V10a6 6 0 0 1 12 0v7l2 1H4zM10 21h4",
  updates: "M12 3v12M7 10l5 5 5-5M5 21h14",
  pixel: "M3 11v3h4l8 4V7l-8 4zM18 9a5 5 0 0 1 0 7",
};

export default function Icon({ name, className = "h-6 w-6" }) {
  const [shape, color] = useSyncExternalStore(watchIcon, readIcon, () => "sun|").split("|");
  const own = name === "settings";
  return (
    <svg className={className} style={own && color ? { color } : undefined} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={(own && SHAPES[shape]) || paths[name]} fill="currentColor" fillOpacity="0.16" />
    </svg>
  );
}
