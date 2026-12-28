"use client";
import { useDoc } from "../lib/useDoc";

const colors = ["#5b21b6", "#1d4ed8", "#047857", "#be123c", "#c2410c", "#0f172a"];

export default function Design({ uid, store }) {
  const { data, change, save, message } = useDoc(`stores/${uid}/config/design`, { color: colors[0], banner: "", announcement: "", logo: "" });
  if (!data) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  return (
    <form onSubmit={save} className="card space-y-3">
      <p className="font-bold">لون المتجر</p>
      <div className="flex gap-3">
        {colors.map((c) => (
          <button type="button" key={c} aria-label={c} onClick={() => change({ target: { name: "color", value: c } })}
            className={`h-10 w-10 rounded-full ${data.color === c ? "ring-4 ring-slate-300" : ""}`} style={{ background: c }} />
        ))}
      </div>
      <input className="input" name="logo" type="url" dir="ltr" pattern="https://.*" placeholder="https:// رابط لوغو المتجر" value={data.logo} onChange={change} />
      <input className="input" name="announcement" maxLength={120} placeholder="شريط إعلان (مثال: توصيل سريع)" value={data.announcement} onChange={change} />
      <input className="input" name="banner" type="url" dir="ltr" pattern="https://.*" placeholder="https:// رابط صورة الغلاف" value={data.banner} onChange={change} />
      {message && <p className="text-center">{message}</p>}
      <button className="btn">حفظ</button>
      <a className="btn2 block" href={"/s/" + store.slug} target="_blank">معاينة المتجر</a>
    </form>
  );
}
