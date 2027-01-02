import { useEffect, useRef, useState } from "react";
import { db, doc, getDoc, mergeDoc } from "./data";
import { diff, rebase } from "./diff";
import { useReturn } from "./useReturn";

// وثيقة إعدادات: نحفظ ما غيرته فقط، ونحدّثها عند الرجوع دون ضياع ما لم تحفظه
export function useSynced(path, initial) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");
  const base = useRef(null);

  async function load() {
    const start = base.current;
    try {
      const fresh = { ...initial, ...(await getDoc(doc(db, path))).data() };
      // حُفظ شيء أثناء الجلب: النسخة المجلوبة قديمة
      if (base.current !== start) return;
      const before = base.current;
      base.current = fresh;
      setData((current) => (current && before ? rebase(fresh, diff(before, current)) : fresh));
    } catch (e) {
      setMessage("تعذر التحميل: " + e.code);
    }
  }
  useEffect(() => { load(); }, [path]);
  useReturn(load);

  async function save(e) {
    e?.preventDefault();
    const sent = data;
    try {
      const patch = diff(base.current, sent);
      if (Object.keys(patch).length) await mergeDoc(doc(db, path), patch);
      base.current = sent;
      setMessage("تم الحفظ ✅");
      load();
      return true;
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
      return false;
    }
  }
  const dirty = !!data && !!base.current && Object.keys(diff(base.current, data)).length > 0;
  // حقول حُفظت خارج save (مثل جلب المعرف): لا تُحسب تغييراً
  const saved = (patch) => { base.current = { ...base.current, ...patch }; setData((d) => ({ ...d, ...patch })); };
  return { data, setData, save, saved, dirty, message, setMessage };
}
