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
    try {
      const fresh = { ...initial, ...(await getDoc(doc(db, path))).data() };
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
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }
  return { data, setData, save, message, setMessage };
}
