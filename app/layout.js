import { Cairo } from "next/font/google";
import "./globals.css";
import PWA from "../components/PWA";

const cairo = Cairo({ subsets: ["arabic", "latin"] });

export const metadata = {
  title: "متجري | أنشئ متجرك الإلكتروني",
  description: "منصة جزائرية لإنشاء المتاجر مع الدفع عند الاستلام",
  icons: { apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#059669" };

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${cairo.className} bg-slate-50 text-slate-900`}>
        {children}
        <PWA />
      </body>
    </html>
  );
}
