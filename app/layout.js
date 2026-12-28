import { Cairo } from "next/font/google";
import "./globals.css";
import PWA from "../components/PWA";

const cairo = Cairo({ subsets: ["arabic", "latin"] });

export const metadata = {
  title: "Rouni Shop | أنشئ متجرك الإلكتروني",
  description: "منصة جزائرية لإنشاء المتاجر مع الدفع عند الاستلام",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#5b21b6" };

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
