"use client";
import { useEffect, useRef, useState } from "react";
import { db, collection, doc, getDocs, limit, orderBy, query, setDoc, startAfter, updateDoc, where } from "../lib/data";
import { wilayas } from "../lib/wilayas";
import ShipButton from "./ShipButton";
import { loadCouriers, shipOrder } from "../lib/shipOrder";
import { moveToTrash } from "../lib/trash";
import { packOrder, readCache, unpackOrder, writeCache } from "../lib/cache";
import Skeleton from "./Skeleton";
import { useReturn } from "../lib/useReturn";
import { getLang } from "../lib/i18n";
import { MANUAL } from "../lib/status.mjs";
import { variantText } from "../lib/pricing.mjs";

const statuses = { new: "جديد", confirmed: "مؤكد", shipping: "قيد التوصيل", delivered: "مسلّمة", returned: "مرتجعة (روتور)", cancelled: "ملغى" };
const at = (o) => o.createdAt?.toMillis?.() || 0;
const types = { home: "للمنزل", desk: "للمكتب", digital: "رقمي" };

import ContactSheet from "./ContactSheet";

export default function Orders({ uid, store, search }) {
  const cacheKey = uid + ":orders";
  const [list, setList] = useState(() => (search ? null : readCache(cacheKey)?.map(unpackOrder) || null));
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [keys, setKeys] = useState({});
  const [notes, setNotes] = useState({});
  const [contact, setContact] = useState(null);
  useEffect(() => { loadCouriers(uid).then(setKeys).catch(() => {}); }, [uid]);
  const patchOrder = (id, patch) => setList((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // تعديلاتك الأحدث من التحميل الجاري لا يمسحها رده القديم (t = Infinity ما دام الحفظ جارياً)
  const edits = useRef({});
  const loaded = useRef(false);
  const mark = (id, patch, t = Infinity) => { edits.current[id] = { patch: { ...edits.current[id]?.patch, ...patch }, t }; };

  // after = آخر طلبية ظاهرة: "المزيد" يقرأ الـ20 التالية فقط
  async function load(after) {
    const started = Date.now();
    try {
      const orders = collection(db, "stores", uid, "orders");
      // رقم الهاتف الكامل يبحث في كل الطلبات، والاسم يبحث في المعروضة
      const byPhone = /^0[5-7][0-9]{8}$/.test(search || "");
      const q = byPhone ? query(orders, where("phone", "==", search))
        : query(orders, orderBy("createdAt", "desc"), ...(after ? [startAfter(at(after), after.id)] : []), limit(search ? 200 : 20));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const e = edits.current[d.id];
        return { id: d.id, ...d.data(), ...(e && e.t >= started && e.patch) };
      }).filter((o) => !o.removed);
      const full = !search && snap.docs.length === 20;
      // التحديث يجدد الأحدث ويُبقي ما فتحته بزر المزيد
      const older = loaded.current && !after && full && rows.length ? (list || []).filter((o) => at(o) < at(rows.at(-1)) || (at(o) === at(rows.at(-1)) && o.id < rows.at(-1).id)) : [];
      setList((l) => (after ? [...l, ...rows] : [...rows, ...older]));
      if (after) setMore(snap.docs.length === 20);
      else if (!older.length) setMore(full);
      loaded.current = true;
      setError("");
    } catch (e) {
      setError("تعذر التحميل: " + e.code);
    }
  }
  useEffect(() => { load(); }, [uid]);
  useReturn(() => { load(); loadCouriers(uid).then(setKeys).catch(() => {}); });
  // آخر 20 طلبية تبقى محفوظة لتظهر فوراً في المرة القادمة
  useEffect(() => { if (!search && list) writeCache(cacheKey, list.slice(0, 20).map(packOrder)); }, [list]);

  const shown = list?.filter((o) => !search || o.phone.includes(search) || o.name.includes(search));

  async function setStatus(order, status) {
    const { id } = order;
    const before = order.status;
    patchOrder(id, { status }); // يظهر فوراً، ونرجعه إذا فشل
    mark(id, { status });
    try {
      await updateDoc(doc(db, "stores", uid, "orders", id), { status });
      mark(id, { status }, Date.now());
    } catch (e) {
      mark(id, { status: before }, Date.now());
      patchOrder(id, { status: before });
      if (e.code === "conflict" || e.code === "invalid-status") load(); // تغيرت من مكان آخر
      return setError(e.code === "conflict" || e.code === "invalid-status" ? "تغيرت حالة الطلبية، حدّثنا القائمة" : "تعذر التعديل: " + e.code);
    }
    // الإرسال التلقائي عند التأكيد
    const auto = keys._auto;
    if (status !== "confirmed" || order.suspicious || !auto?.on || !auto.courier || order.tracking || order.sending || order.type === "digital") return;
    const note = (text) => setNotes((n) => ({ ...n, [id]: text }));
    note("جارٍ الإرسال إلى " + auto.courier + "...");
    try {
      const { patch, message } = await shipOrder({ uid, store, order: { ...order, status }, courier: auto.courier, ask: false, keys });
      if (patch) { mark(id, patch, Date.now()); patchOrder(id, patch); }
      note(message || "");
    } catch (e) {
      note("لم تُرسل تلقائياً: " + e.message);
    }
  }

  async function block(o) {
    if (!confirm("حظر هذا الزبون (الرقم والجهاز وعنوان IP)؟")) return;
    try {
      await setDoc(doc(db, "stores", uid, "blocked", o.phone), { phone: o.phone, name: o.name, devices: o.device ? [o.device] : [], ips: o.ip ? [o.ip] : [], at: Date.now() });
      setNotes((n) => ({ ...n, [o.id]: "تم الحظر. تجده في الإعدادات ← الزبائن المحظورون" }));
    } catch (e) {
      setError("تعذر الحظر: " + e.code);
    }
  }

  async function remove(id) {
    if (!confirm("نقل الطلبية إلى سلة المحذوفات؟")) return;
    const before = list;
    setList((l) => l.filter((o) => o.id !== id));
    mark(id, { removed: true });
    try {
      await moveToTrash(uid, "orders", id);
      mark(id, { removed: true }, Date.now());
    } catch (e) {
      delete edits.current[id];
      setList(before);
      setError("تعذر الحذف: " + e.code);
    }
  }

  if (!list) return error ? <p className="text-red-600">{error}</p> : <Skeleton />;

  return (
    <div className="space-y-3">
      {error && <p className="text-red-600">{error}</p>}
      <button className="btn2 w-full" onClick={() => load()}>تحديث القائمة</button>
      {search && <p className="text-sm text-slate-600">نتائج البحث عن: {search}</p>}
      {shown.length === 0 && <p className="text-center text-slate-500">{search ? "لا توجد نتيجة." : "لا توجد طلبات بعد."}</p>}
      {shown.map((o) => (
        <div key={o.id} className="card space-y-2">
          <div className="flex justify-between gap-2">
            <p data-raw className="font-bold">{o.name}</p>
            <p className="font-bold text-violet-700">{o.total} دج</p>
          </div>
          {o.suspicious && <p className="rounded-lg bg-red-100 p-2 text-sm font-bold text-red-700">⚠️ مشبوهة / مكررة{o.reason ? ": " + o.reason : ""}{o.attempts ? ` · ${o.attempts} محاولات خلال 5 دقائق` : ""}</p>}
          <p className="text-sm">{o.productName}{variantText(o) ? ` (${variantText(o)})` : ""} × {o.qty}{o.bumpName ? ` + ${o.bumpName}` : ""}</p>
          <p className="text-sm text-slate-600">
            {types[o.type]}{o.wilaya ? ` · ${wilayas[o.wilaya - 1]?.name} · ${o.commune}` : ""}
            {" · "}{o.createdAt?.toDate().toLocaleString({ en: "en-GB", fr: "fr-DZ" }[getLang()] || "ar-DZ")}
          </p>
          <ShipButton uid={uid} store={store} order={o} keys={keys} note={notes[o.id]}
            onChange={(patch) => { mark(o.id, patch, Date.now()); patchOrder(o.id, patch); }} />
          <div className="flex gap-2">
            <button className="oc-open shrink-0" onClick={() => setContact(o)}>تواصل</button>
            <select className="input" value={o.status} onChange={(e) => setStatus(o, e.target.value)}>
              {Object.entries(statuses).filter(([k]) => k === o.status || MANUAL[o.status]?.includes(k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="btn2 shrink-0 text-red-600" onClick={() => remove(o.id)}>حذف</button>
          </div>
          <button className="btn2 w-full text-red-600" onClick={() => block(o)}>حظر الزبون (الرقم + الجهاز + IP)</button>
        </div>
      ))}
      {contact && <ContactSheet order={contact} store={store} close={() => setContact(null)} />}
      {more && <button className="btn2 w-full" onClick={() => load(list.at(-1))}>المزيد</button>}
    </div>
  );
}
