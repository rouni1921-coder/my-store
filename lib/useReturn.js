import { useEffect, useRef } from "react";

// عند الرجوع إلى التطبيق بعد غياب، نجلب ما تغير في الأجهزة الأخرى
export function useReturn(load) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    let left = 0;
    const check = () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > 15000) { left = 0; latest.current(); }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
}
