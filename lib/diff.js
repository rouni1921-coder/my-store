const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// الحقول التي تغيرت فقط (للحفظ دون مسح ما عدله جهاز آخر)
export function diff(before = {}, after = {}) {
  const patch = {};
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[k], b = after[k];
    if (b === undefined) { if (a !== undefined) patch[k] = { __del: true }; }
    else if (isMap(b)) {
      const inner = diff(isMap(a) ? a : {}, b);
      if (Object.keys(inner).length || !isMap(a)) patch[k] = inner;
    } else if (JSON.stringify(a) !== JSON.stringify(b)) patch[k] = b;
  }
  return patch;
}

// تعديلاتك غير المحفوظة فوق النسخة الأحدث من السيرفر
export function rebase(fresh, patch) {
  const out = { ...fresh };
  for (const [k, v] of Object.entries(patch)) {
    if (v?.__del) delete out[k];
    else out[k] = isMap(v) ? rebase(isMap(out[k]) ? out[k] : {}, v) : v;
  }
  return out;
}
