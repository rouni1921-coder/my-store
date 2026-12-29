import Link from "next/link";
import { APK_URL } from "../lib/install";

const features = [
  ["💵", "الدفع عند الاستلام", "نموذج طلب سريع يناسب الزبون الجزائري."],
  ["🚚", "69 ولاية", "سعر للمنزل وسعر للمكتب في كل ولاية."],
  ["📱", "من هاتفك", "سيّر المنتجات والطلبيات أينما كنت."],
  ["🛡️", "حماية الطلبيات", "منع تكرار الطلب من نفس الرقم خلال 10 دقائق."],
  ["📦", "ملموس ورقمي", "بع السلع والمنتجات الرقمية."],
  ["🔗", "رابط خاص", "متجر باسمك تشاركه مع زبائنك."],
];

export default function Home() {
  return (
    <main>
      <section className="bg-gradient-to-b from-violet-900 to-violet-700 px-5 py-16 text-center text-white">
        <img src="/icon-512.png" alt="homez ezy life" className="mx-auto mb-4 h-40 w-40 rounded-3xl" />
        <p className="mb-2 text-2xl font-black">homez ezy life</p>
        <h1 className="mx-auto max-w-2xl text-4xl font-black leading-snug">متجرك الإلكتروني جاهز في دقائق</h1>
        <p className="mx-auto mt-4 max-w-xl text-violet-100">منصة جزائرية لإدارة المنتجات والطلبيات والتوصيل في مكان واحد.</p>
        <div className="mx-auto mt-8 flex max-w-sm flex-col gap-3">
          <Link href="/signup" className="rounded-xl bg-amber-400 p-4 font-bold text-slate-900">ابدأ متجرك مجاناً</Link>
          <Link href="/login" className="rounded-xl border border-white/50 p-4 font-bold">تسجيل الدخول</Link>
          <a href={APK_URL} className="rounded-xl border border-white/50 p-4 font-bold">حمّل تطبيق أندرويد (APK)</a>
        </div>
      </section>
      <section className="mx-auto grid max-w-4xl gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([icon, title, text]) => (
          <div key={title} className="card">
            <div className="text-3xl">{icon}</div>
            <h2 className="mt-2 font-bold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
