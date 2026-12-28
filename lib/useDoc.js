import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

// تحميل وثيقة إعدادات وحفظها
export function useDoc(path, initial) {
  const [data, setData] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    getDoc(doc(db, path))
      .then((s) => setData({ ...initial, ...s.data() }))
      .catch((e) => setMessage("تعذر التحميل: " + e.code));
  }, [path]);

  const change = (e) => { setData({ ...data, [e.target.name]: e.target.value }); setMessage(""); };
  async function save(e) {
    e?.preventDefault();
    try {
      await setDoc(doc(db, path), data);
      setMessage("تم الحفظ ✅");
    } catch (err) {
      setMessage("تعذر الحفظ: " + err.code);
    }
  }
  return { data, change, save, message };
}
