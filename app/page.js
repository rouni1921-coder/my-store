import LoginForm from "../components/LoginForm";
import { APK_URL } from "../lib/install";

export const metadata = { alternates: { canonical: "/" } };

// يساعد محركات البحث على ربط الاسم العربي واللاتيني بنفس الموقع
const site = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "homez ezy life",
  alternateName: ["هوم إيزي لايف", "هوم ايزي لايف", "Homez Ezy Life", "HomezEzyLife"],
  url: "https://my-store.rouni1921.workers.dev/",
};

// الصفحة الرئيسية هي نفس شاشة الدخول التي تظهر في التطبيق
export default function Home() {
  const about = (
    <div className="w-full max-w-sm space-y-2 text-center text-sm text-slate-600">
      <h1 className="font-bold text-brand-900">هوم إيزي لايف (homez ezy life): أنشئ متجرك الإلكتروني</h1>
      <p>منصة جزائرية لإدارة المنتجات والطلبيات والتوصيل مع الدفع عند الاستلام.</p>
      <p lang="fr" dir="ltr">homez ezy life : créez votre boutique en ligne en Algérie, avec paiement à la livraison.</p>
      <p lang="en" dir="ltr">homez ezy life: create your online store in Algeria, with cash on delivery.</p>
      <a href={APK_URL} className="inline-block font-bold text-brand-700">حمّل تطبيق أندرويد</a>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site) }} />
    </div>
  );
  return <LoginForm extra={about} />;
}
