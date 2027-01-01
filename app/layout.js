import { Baloo_Bhaijaan_2, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import PWA from "../components/PWA";
import I18n from "../components/I18n";

const font = Baloo_Bhaijaan_2({ subsets: ["arabic", "latin", "latin-ext"] });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", preload: false });

export const metadata = {
  metadataBase: new URL("https://homezezylife.comni.site"),
  title: "homez ezy life | هوم إيزي لايف",
  description: "homez ezy life (هوم إيزي لايف): منصة جزائرية لإنشاء متجرك الإلكتروني مع الدفع عند الاستلام. افتح حسابك الآن.",
  applicationName: "homez ezy life",
  openGraph: { title: "homez ezy life", siteName: "homez ezy life", images: ["/icon-512.png"], locale: "ar_DZ", type: "website" },
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
export const viewport = { themeColor: "#e9f1ef" };

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${font.className} ${plex.variable} bg-slate-50 text-slate-900`}>
        {children}
        <PWA />
        <I18n />
      </body>
    </html>
  );
}
