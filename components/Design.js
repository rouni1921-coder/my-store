"use client";
import { useSynced } from "../lib/useSynced";
import ThemeEditor, { Upload } from "./ThemeEditor";

export default function Design({ uid, store }) {
  const { data, setData, save, message, setMessage } = useSynced(`stores/${uid}/config/design`, { banner: "", announcement: "", logo: "" });
  if (!data) return <p className="text-center">{message || "جارٍ التحميل..."}</p>;
  const set = (patch) => { setData((d) => ({ ...d, ...patch })); setMessage(""); };
  const identity = (
    <section className="cz-panel">
      <div className="cz-head"><span aria-hidden="true">✨</span><div><h3>هوية المتجر</h3></div></div>
      <Upload uid={uid} label="لوغو المتجر" kind="product" value={data.logo} onChange={(logo) => set({ logo })} />
      <Upload uid={uid} label="صورة الغلاف" kind="background" value={data.banner} onChange={(banner) => set({ banner })} />
      <label className="cz-field">شريط الإعلان
        <input maxLength={120} placeholder="توصيل سريع لكل الولايات" value={data.announcement} onChange={(e) => set({ announcement: e.target.value })} />
      </label>
      <label className="cz-field">رقم واتساب يظهر للزبائن (اختياري)
        <input type="tel" dir="ltr" maxLength={10} placeholder="05XXXXXXXX" value={data.whatsapp || ""} onChange={(e) => set({ whatsapp: e.target.value.replace(/\D/g, "") })} />
      </label>
    </section>
  );
  return (
    <form onSubmit={save} className="cz-page">
      <div className="cz-title">
        <h1>مُخصّص المتجر</h1>
        <button type="button" aria-label="رجوع" onClick={() => history.back()}>←</button>
      </div>
      <ThemeEditor uid={uid} value={data} set={set} identity={identity} />
      <div className="cz-bar">
        {message && <p>{message}</p>}
        <button className="cz-save">✓ حفظ التغييرات</button>
        <a href={"/s/" + store.slug} target="_blank">👁 معاينة المتجر</a>
      </div>
    </form>
  );
}
