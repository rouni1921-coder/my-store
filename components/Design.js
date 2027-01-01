"use client";
import { useSynced } from "../lib/useSynced";
import ThemeEditor, { Upload } from "./ThemeEditor";

export default function Design({ uid, store }) {
  const { data, setData, save, message, setMessage } = useSynced(`stores/${uid}/config/design`, { banner: "", announcement: "", logo: "" });
  if (!data) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  const set = (patch) => { setData((d) => ({ ...d, ...patch })); setMessage(""); };
  return (
    <form onSubmit={save} className="card space-y-4">
      <ThemeEditor uid={uid} value={data} set={set} />
      <div className="space-y-1">
        <p className="text-sm font-bold">عدد المنتجات في الصف</p>
        <div className="flex gap-2">
          {["1", "2"].map((n) => (
            <button type="button" key={n} className={`btn2 flex-1 ${(data.columns || "2") === n ? "selected" : ""}`} aria-pressed={(data.columns || "2") === n} onClick={() => set({ columns: n })}>{n}</button>
          ))}
        </div>
      </div>
      <input className="input" name="announcement" maxLength={120} placeholder="شريط إعلان (مثال: توصيل سريع)" value={data.announcement} onChange={(e) => set({ announcement: e.target.value })} />
      <Upload uid={uid} label="لوغو المتجر" kind="product" value={data.logo} onChange={(logo) => set({ logo })} />
      <Upload uid={uid} label="صورة الغلاف" kind="background" value={data.banner} onChange={(banner) => set({ banner })} />
      {message && <p className="text-center">{message}</p>}
      <div className="sf-save">
        <button className="btn">حفظ</button>
        <a className="btn2" href={"/s/" + store.slug} target="_blank">معاينة المتجر</a>
      </div>
    </form>
  );
}
