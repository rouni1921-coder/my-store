import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-6 text-center">
      <h1 className="text-3xl font-bold">متجري</h1>
      <p className="mt-3 text-slate-600">أنشئ متجرك الإلكتروني وابدأ البيع.</p>
      <Link href="/signup" className="mt-6 block rounded-lg bg-emerald-600 p-3 font-bold text-white">
        سجل كتاجر
      </Link>
      <Link href="/login" className="mt-3 block rounded-lg border border-emerald-600 p-3 text-emerald-700">
        دخول
      </Link>
    </main>
  );
}
