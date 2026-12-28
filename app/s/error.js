"use client";
export default function Error({ reset }) {
  return (
    <div className="p-10 text-center">
      <p className="mb-3">تعذر تحميل المتجر</p>
      <button className="btn2" onClick={reset}>أعد المحاولة</button>
    </div>
  );
}
