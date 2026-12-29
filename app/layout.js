import { Cairo } from "next/font/google";
import "./globals.css";
import PWA from "../components/PWA";

const cairo = Cairo({ subsets: ["arabic", "latin"] });

export const metadata = {
  metadataBase: new URL("https://my-store.rouni1921.workers.dev"),
  title: "homez ezy life | هوم إيزي لايف",
  description: "homez ezy life (هوم إيزي لايف): منصة جزائرية لإنشاء متجرك الإلكتروني مع الدفع عند الاستلام. افتح حسابك الآن.",
  applicationName: "homez ezy life",
  openGraph: { title: "homez ezy life", siteName: "homez ezy life", images: ["/icon-512.png"], locale: "ar_DZ", type: "website" },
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
