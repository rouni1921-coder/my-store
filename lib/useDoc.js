import { useSynced } from "./useSynced";

// تحميل وثيقة إعدادات وحفظها
export function useDoc(path, initial) {
  const { data, setData, save, message, setMessage } = useSynced(path, initial);
  const change = (e) => { setData({ ...data, [e.target.name]: e.target.value }); setMessage(""); };
  return { data, change, save, message };
}
