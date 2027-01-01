"use client";
import { FEATURES } from "../lib/features";

export default function Updates({ preview, setPreview }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">الخصائص المعلّقة تظهر لك وحدك عند تجربتها، ولا تصل للتجار حتى تطلب إطلاقها.</p>
      {FEATURES.map((f) => (
        <div key={f.id} className="card space-y-2">
          <p className="font-bold">{f.title}</p>
          <p className="text-sm text-slate-600">{f.note}</p>
          <p className="text-xs text-slate-500" dir="ltr">{f.date}</p>
          {f.released ? <p className="font-bold">مطلقة للجميع ✅</p> : (
            <>
              <p className="font-bold">معلّقة ⏳</p>
              <button className={`btn2 w-full ${preview[f.id] !== false ? "selected" : ""}`} aria-pressed={preview[f.id] !== false}
                onClick={() => setPreview({ ...preview, [f.id]: preview[f.id] === false })}>
                {preview[f.id] !== false ? "إيقاف التجربة" : "جرّبها في حسابي"}
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
