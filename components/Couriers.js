"use client";
import { useEffect, useState } from "react";
import { db, doc, mergeDoc } from "../lib/data";
import { couriers, isLinked, top } from "../lib/couriers.mjs";
import { callShip, loadCouriers } from "../lib/shipOrder";
import Skeleton from "./Skeleton";
import Webhook from "./Webhook";
import { diff } from "../lib/diff";
import { useReturn } from "../lib/useReturn";

const colorOf = (name) => top.find(([n, , family]) => n === name || family?.includes(name))?.[1];
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// الشعار من public/couriers/<الاسم>.png إن وُجد، وإلا حرف الشركة
function Logo({ name }) {
  const [missing, setMissing] = useState(false);
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-xl font-black text-white" style={{ background: colorOf(name) }}>
      {missing ? name[0] : <img src={`/couriers/${slug(name)}.png`} alt="" className="h-full w-full bg-white object-contain" onError={() => setMissing(true)} />}
    </span>
  );
}

export default function Couriers({ uid }) {
  const [keys, setKeys] = useState(null);
  const [message, setMessage] = useState("");
  const [sheet, setSheet] = useState(null); // اسم البطاقة المفتوحة
  const [name, setName] = useState(null); // الشركة المختارة للربط
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);

  const reload = () => loadCouriers(uid).then(setKeys).catch((e) => setMessage("تعذر التحميل: " + e.code));
  useEffect(() => { reload(); }, [uid]);
  useReturn(reload);

  if (!keys) return message ? <p className="text-center">{message}</p> : <Skeleton />;

  const linked = Object.keys(couriers).filter((c) => isLinked(keys, c));
  const auto = keys._auto || {};

  async function store(next, done) {
    try {
      const patch = diff(keys, next);
      if (Object.keys(patch).length) await mergeDoc(doc(db, "stores", uid, "private", "couriers"), patch);
      setKeys(next);
      setMessage(done);
      return true;
    } catch (e) {
      setMessage("تعذر الحفظ: " + e.code);
    }
  }
  const choose = (n) => { setName(n); setForm(keys[n] || {}); setMessage(""); };
  const open = (n, family) => { setSheet(n); setName(null); setMessage(""); if (!family) choose(n); };
  const close = () => { setSheet(null); setName(null); setMessage(""); };

  async function link(e) {
    e.preventDefault();
    const clean = Object.fromEntries(couriers[name].fields.map(([f]) => {
      const v = (form[f] || "").trim();
      return [f, f === "domain" ? v.toLowerCase() : v];
    }));
    const next = { ...keys, [name]: clean };
    if (!auto.courier) next._auto = { on: false, courier: name };
    await store(next, "تم الربط ✅");
  }
  async function unlink() {
    if (!confirm("إلغاء ربط " + name + "؟")) return;
    const next = { ...keys };
    delete next[name];
    if (auto.courier === name) next._auto = { on: false, courier: "" };
    if (await store(next, "تم إلغاء الربط")) setForm({});
  }
  async function test() {
    setBusy(true);
    setMessage("جارٍ الاختبار...");
    try {
      const out = await callShip({ courier: name, keys: keys[name], test: true });
      setMessage(out.ok ? "المفاتيح تعمل ✅" : out.error);
    } catch {
      setMessage("انقطع الاتصال");
    }
    setBusy(false);
  }
  const setAuto = (patch) => store({ ...keys, _auto: { ...auto, ...patch } }, "تم الحفظ ✅");

  const family = top.find(([n]) => n === sheet)?.[2];

  return (
    <div className="space-y-3">
      <div className="card space-y-3">
        <label className="flex items-center justify-between gap-3 font-bold">
          الإرسال التلقائي عند تأكيد الطلبية
          <input type="checkbox" className="h-6 w-6 accent-violet-600" checked={!!auto.on} disabled={!linked.length}
            onChange={(e) => setAuto({ on: e.target.checked, courier: auto.courier || linked[0] })} />
        </label>
        <select className="input" value={auto.courier || ""} disabled={!linked.length} onChange={(e) => setAuto({ courier: e.target.value, on: !!auto.on && !!e.target.value })}>
          <option value="">{linked.length ? "الشركة الافتراضية" : "اربط شركة أولاً"}</option>
          {linked.map((c) => <option key={c}>{c}</option>)}
        </select>
        {!sheet && message && <p className="text-center text-sm">{message}</p>}
      </div>

      {top.map(([n, , fam]) => {
        const count = (fam || [n]).filter((c) => linked.includes(c)).length;
        return (
          <button key={n} className="card flex w-full items-center gap-3 text-start" onClick={() => open(n, fam)}>
            <Logo name={n} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold" dir="ltr" style={{ textAlign: "right" }}>{n}</span>
              <span className="block text-xs text-slate-600">
                {fam ? fam.length + " شركات في العائلة" : couriers[n].beta ? "تجريبي" : "ربط مباشر"}
                {count > 0 && ` · مربوطة: ${count}`}
              </span>
            </span>
            <span className={count ? "btn2 text-green-700" : "btn2 text-violet-700"}>{count ? "✅" : "ربط"}</span>
          </button>
        );
      })}

      <Webhook uid={uid} />

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={close}>
          <div className="glass max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <p className="text-lg font-black">{name || "عائلة " + sheet}</p>
              <button className="btn2" onClick={name && family ? () => { setName(null); setMessage(""); } : close}>{name && family ? "رجوع" : "إغلاق"}</button>
            </div>

            {!name && family.map((c) => (
              <button key={c} className="card flex w-full items-center gap-3 text-start" onClick={() => choose(c)}>
                <Logo name={c} />
                <span className="flex-1 font-bold">{c === "Ecotrack" ? "شركة Ecotrack أخرى" : c}</span>
                {linked.includes(c) && <span>✅</span>}
              </button>
            ))}

            {name && (
              <form key={name} onSubmit={link} className="space-y-3">
                {couriers[name].beta && <p className="rounded-xl bg-amber-100 p-3 text-sm">ربط تجريبي: جرّب بطلبية واحدة وتأكد من ظهورها في حساب الشركة.</p>}
                {couriers[name].fields.map(([f, label]) => (
                  <input key={f} className="input" dir="ltr" required autoComplete="off" type={f === "token" ? "password" : "text"}
                    placeholder={label} value={form[f] || ""} onChange={(e) => { setForm({ ...form, [f]: e.target.value }); setMessage(""); }} />
                ))}
                {message && <p className="text-center text-sm">{message}</p>}
                <button className="btn">{linked.includes(name) ? "حفظ التعديل" : "ربط"}</button>
                {linked.includes(name) && (
                  <div className="flex gap-2">
                    {couriers[name].api !== "noest" && <button type="button" className="btn2 flex-1" disabled={busy} onClick={test}>اختبار المفاتيح</button>}
                    <button type="button" className="btn2 flex-1 text-red-600" onClick={unlink}>إلغاء الربط</button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
