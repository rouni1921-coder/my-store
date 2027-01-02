import { publicId } from "./images.mjs";
import { GALLERY_LINE, parseGallery } from "../gallery.mjs";
import { validPhone } from "../phone.mjs";
import { discountOf, offerFor, subtotalOf } from "../pricing.mjs";
import { MANUAL } from "../status.mjs";
import { isSecret, open, seal } from "./seal.mjs";
// قلب قاعدة D1: نفس صلاحيات firestore.rules لكن على الخادم.
// كل وثيقة سطر في الجدول docs (path, col, data).

export const ADMIN = "rouni1921@gmail.com";
const LOCK_MS = 10 * 60 * 1000;
const OLD_MS = 10 * 60 * 1000;
export const CART_MS = 30 * 24 * 60 * 60 * 1000;
const snapshotOf = (p) => ({
  unit: p.sale > 0 ? p.sale : p.price, name: p.name, bump: p.bump || "", bumpPrice: p.bumpPrice ?? 0,
  offers: p.offers || [], colors: p.colors || [], sizes: p.sizes || [],
});
const PHONE = /^0[5-7][0-9]{8}$/;
// سلة المحذوفات: تبقى العناصر يومين ثم تُمسح نهائياً
export const TRASH_MS = 2 * 24 * 60 * 60 * 1000;
const TRASHABLE = ["products", "orders", "coupons", "pages", "carts"];

// الحماية من الطلبات الوهمية (لا يوجد سقف يومي)
export const COOLDOWN_MS = 30 * 1000; // بين طلبين من نفس الجهاز أو IP
export const BURST_MS = 5 * 60 * 1000;
export const BURST_MAX = 4; // أكثر من 4 محاولات في 5 دقائق: حظر وتنبيه
export const HALF_MS = 12 * 60 * 60 * 1000;
export const HALF_MAX = 10; // أكثر من 10 طلبيات في 12 ساعة: حظر وتنبيه
const KEEP_MS = 24 * 60 * 60 * 1000; // مدة سجل المحاولات
const HIT_MS = 10 * 60 * 1000;
const HIT_MAX = 60; // كتابات مجهولة من نفس العنوان في 10 دقائق

// تنبيه واحد لكل حالة كل 10 دقائق
async function once(db, key, now) {
  const r = await db.prepare(
    `INSERT INTO docs (path, col, data) VALUES (?, 'alerts', ?)
     ON CONFLICT(path) DO UPDATE SET data = excluded.data WHERE json_extract(docs.data,'$.at') < ?`
  ).bind("alerts/" + key, JSON.stringify({ at: now }), now - LOCK_MS).run();
  return r.meta.changes === 1;
}

// عداد في القاعدة (وليس في ذاكرة السيرفر) حتى يشترك فيه كل السيرفرات
export async function throttle(db, key, now = Date.now()) {
  if (!key) return;
  const row = await db.prepare(
    `INSERT INTO docs (path, col, data) VALUES (?, 'hits', ?)
     ON CONFLICT(path) DO UPDATE SET data = CASE WHEN json_extract(docs.data,'$.until') < ? THEN excluded.data
       ELSE json_set(docs.data, '$.n', json_extract(docs.data,'$.n') + 1) END
     RETURNING json_extract(data,'$.n') AS n`
  ).bind("hits/" + key, JSON.stringify({ n: 1, until: now + HIT_MS }), now).first();
  if (row.n > HIT_MAX) throw new DbError("too-many");
}

// شروط القبول بصيغة SQL. "نفس الشخص" = نفس الرقم أو الجهاز أو IP
function rules(who, now) {
  const { uid, phone, device, ip, path } = who, col = `attempts/${uid}`, blockedCol = `stores/${uid}/blocked`;
  const hardware = "((? != '' AND json_extract(a.data,'$.device') = ?) OR (? != '' AND json_extract(a.data,'$.ip') = ?))";
  const hw = [device, device, ip, ip];
  const person = `(json_extract(a.data,'$.phone') = ? OR ${hardware})`;
  const me = [phone, ...hw];
  return {
    blocked: [`EXISTS (SELECT 1 FROM docs b WHERE b.col = ? AND (b.path = ?
        OR EXISTS (SELECT 1 FROM json_each(b.data,'$.devices') WHERE value = ?)
        OR EXISTS (SELECT 1 FROM json_each(b.data,'$.ips') WHERE value = ?)))`,
      [blockedCol, `${blockedCol}/${phone}`, device, ip]],
    // rowid = ترتيب التسجيل في القاعدة، فالمحاولة الخامسة ترى الأربع التي قبلها حتى لو تزامنت
    burst: [`(SELECT count(*) FROM docs a WHERE a.col = ? AND json_extract(a.data,'$.at') > ? AND a.rowid <= (SELECT rowid FROM docs WHERE path = ?) AND ${person}) > ?`,
      [col, now - BURST_MS, path, ...me, BURST_MAX]],
    half: [`(SELECT count(*) FROM docs a WHERE a.col = ? AND json_extract(a.data,'$.at') > ? AND a.path != ? AND json_extract(a.data,'$.ok') = 1 AND ${person}) >= ?`,
      [col, now - HALF_MS, path, ...me, HALF_MAX]],
    cooldown: [`EXISTS (SELECT 1 FROM docs a WHERE a.col = ? AND json_extract(a.data,'$.at') > ? AND a.path != ? AND json_extract(a.data,'$.ok') = 1 AND ${hardware})`,
      [col, now - COOLDOWN_MS, path, ...hw]],
  };
}
const CODES = [["blocked", "blocked"], ["burst", "too-many"], ["half", "limit"], ["cooldown", "cooldown"]];

// تسجيل المحاولة (مقبولة أو لا)، ثم يقرر الحجز داخل نفس معاملة الحفظ
async function attempt(db, o, ctx, now) {
  const uid = o.seg[1], { phone, name } = o.after, col = `attempts/${uid}`;
  const who = { uid, phone, device: ctx.device || "", ip: ctx.ip || "", order: o.path.split("/").pop(), path: `${col}/${now}_${crypto.randomUUID()}` };
  const data = { at: now, phone, name: name.trim().toLowerCase(), device: who.device, ip: who.ip, order: who.order, ok: 0 };
  await db.prepare("INSERT INTO docs (path, col, data) VALUES (?, ?, ?)").bind(who.path, col, JSON.stringify(data)).run();
  const list = rules(who, now);
  const where = CODES.map(([k]) => `NOT (${list[k][0]})`).join(" AND ");
  const claim = db.prepare(`UPDATE docs SET data = json_set(data, '$.ok', 1) WHERE path = ? AND ${where}`)
    .bind(who.path, ...CODES.flatMap(([k]) => list[k][1]));
  return { ...who, list, claim };
}

// سبب الرفض
async function refusal(db, who) {
  for (const [k, code] of CODES) {
    const [sql, binds] = who.list[k];
    if ((await db.prepare(`SELECT ${sql} AS x`).bind(...binds).first()).x) return code;
  }
  return "cooldown";
}

// مشبوهة: نفس الجهاز بأرقام مختلفة أو نفس الرقم بأسماء مختلفة. وتنبيه عند تجاوز الحدود
async function review(db, who, code, now, events) {
  const { uid, phone, device, ip } = who;
  const { results } = await db.prepare(
    "SELECT data FROM docs WHERE col = ? AND json_extract(data,'$.at') > ? ORDER BY path DESC LIMIT 1000"
  ).bind(`attempts/${uid}`, now - KEEP_MS).all();
  const rows = results.map((r) => JSON.parse(r.data));
  const sameHardware = (a) => (!!device && a.device === device) || (!!ip && a.ip === ip);
  const mine = rows.filter((a) => (device ? a.device === device : !!ip && a.ip === ip));
  const samePhone = rows.filter((a) => a.phone === phone);
  const reasons = [];
  if (new Set(mine.map((a) => a.phone)).size > 1) reasons.push("نفس الجهاز بأرقام مختلفة");
  if (new Set(samePhone.map((a) => a.name)).size > 1) reasons.push("نفس الرقم بأسماء مختلفة");
  const paths = (list) => [...new Set(list.map((a) => `stores/${uid}/orders/${a.order}`))];
  const mark = [];
  if (reasons.length) mark.push({ paths: paths([...mine, ...samePhone]), patch: { suspicious: true, reason: reasons.join("، ") } });

  if (code === "too-many" || code === "limit") {
    const since = now - (code === "limit" ? HALF_MS : BURST_MS);
    const same = rows.filter((a) => a.at > since && (a.phone === phone || sameHardware(a)));
    const count = code === "limit" ? same.filter((a) => a.ok).length : same.length;
    mark.push({ paths: paths(same), patch: code === "limit" ? { suspicious: true, reason: "أكثر من 10 طلبيات خلال 12 ساعة" } : { suspicious: true, attempts: count } });
    if (await once(db, `${uid}_${code}_${device || ip || phone}`, now)) events.push({ type: code, uid, phone, count });
  } else if (!code && reasons.length && await once(db, `${uid}_flag_${phone}`, now))
    events.push({ type: "suspicious", uid, phone, reason: reasons.join("، ") });
  await flag(db, mark);
}

async function flag(db, mark) {
  for (const { paths, patch } of mark) {
    const list = paths.slice(0, 50);
    if (!list.length) continue;
    const set = Object.keys(patch).map((k) => `'$.${k}', ${k === "suspicious" ? "json('true')" : "?"}`).join(", ");
    const values = Object.entries(patch).filter(([k]) => k !== "suspicious").map(([, v]) => v);
    await db.prepare(`UPDATE docs SET data = json_set(data, ${set}) WHERE path IN (${list.map(() => "?").join(",")})`)
      .bind(...values, ...list).run();
  }
}

export class DbError extends Error {
  constructor(code = "permission-denied") { super(code); this.code = code; }
}
const deny = () => { throw new DbError(); };
const need = (ok) => ok || deny();

const str = (v, max) => typeof v === "string" && v.length <= max;
const int = Number.isInteger;
const only = (obj, keys) => Object.keys(obj).every((k) => keys.includes(k));
const changed = (a = {}, b = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
const isAdmin = (u) => !!u && u.email === ADMIN && u.emailVerified === true;

export function parsePath(path, kind) {
  const s = typeof path === "string" && path.length <= 300 ? path.split("/") : [];
  need(s.length && s.length <= 6 && s.every((x) => x && x.length <= 128));
  need(s.length % 2 === (kind === "col" ? 1 : 0));
  return s;
}

export async function readDoc(db, path) {
  const row = await db.prepare("SELECT data FROM docs WHERE path = ?").bind(path).first();
  if (!row) return null;
  return isSecret(path) ? open(JSON.parse(row.data)) : JSON.parse(row.data);
}

export async function readDocs(db, paths) {
  const { results } = await db.prepare(`SELECT path, data FROM docs WHERE path IN (${paths.map(() => "?").join(",")})`).bind(...paths).all();
  return Promise.all(paths.map((p) => {
    const row = results.find((r) => r.path === p);
    if (!row) return null;
    return isSecret(p) ? open(JSON.parse(row.data)) : JSON.parse(row.data);
  }));
}

// صورة لم تعد مستعملة: تنتظر في القائمة حتى يمسحها التنظيف (lib/db/images.mjs)
const discard = (db, url, now) => upsert(db, "garbage/" + url, "garbage", JSON.stringify({ url, at: now }));

// المحذوفات المنتهية: نسجل صورها ثم نمسحها. where = شرط على العمود col
async function purge(db, where, col, now) {
  const expired = `col ${where} ? AND json_extract(data,'$.deletedAt') < ?`;
  await db.prepare(
    `INSERT OR IGNORE INTO docs (path, col, data)
     SELECT 'garbage/' || json_extract(data,'$.item.image'), 'garbage', json_object('url', json_extract(data,'$.item.image'), 'at', json_extract(data,'$.deletedAt'))
     FROM docs WHERE ${expired} AND json_extract(data,'$.item.image') LIKE 'https://res.cloudinary.com/%'`
  ).bind(col, now - TRASH_MS).run();
  const { results } = await db.prepare(
    `SELECT json_extract(data,'$.item.gallery') AS gallery, json_extract(data,'$.deletedAt') AS at FROM docs
     WHERE ${expired} AND json_extract(data,'$.item.gallery') != ''`
  ).bind(col, now - TRASH_MS).all();
  for (const row of results)
    for (const { url } of parseGallery(row.gallery)) if (publicId(url)) await discard(db, url, row.at).run();
  await db.prepare(`DELETE FROM docs WHERE ${expired}`).bind(col, now - TRASH_MS).run();
}

/* ---------- القراءة ---------- */

function canGet(user, s) {
  const [a, id, sub, sid] = s;
  if (a === "platform" || a === "slugs") return s.length === 2;
  if (a === "payments") return "payment";
  if (a !== "stores") return false;
  if (s.length === 2) return "store"; // فيها الهاتف والخطة: لصاحبها والمدير فقط
  if (user?.uid === id) return true;
  return s.length === 4 && (["products", "pages", "coupons"].includes(sub) || (sub === "config" && ["rates", "design", "pixels"].includes(sid)));
}

// حساب لم يؤكد بريده يعامل كزائر: لا يرى بيانات الزبائن ولا يعدل
const verified = (user) => (user?.emailVerified === true ? user : null);

export async function get(db, user, path) {
  const signed = user;
  user = verified(user);
  const s = parsePath(path, "doc");
  const rule = canGet(user, s);
  need(rule);
  if (rule === "store") need(signed?.uid === path.split("/")[1] || isAdmin(user));
  const data = await readDoc(db, path);
  if (rule === "payment") need(isAdmin(user) || (user && data?.uid === user.uid));
  return data;
}

function canList(user, s, where) {
  if (s[0] === "stores" && s.length === 1) return isAdmin(user);
  if (s[0] === "payments" && s.length === 1)
    return isAdmin(user) || (!!user && where.some(([f, op, v]) => f === "uid" && op === "==" && v === user.uid));
  if (s[0] !== "stores" || s.length !== 3) return false;
  return s[2] === "products" || user?.uid === s[1];
}

const OPS = { "==": "=", ">=": ">=", "<=": "<=" };
function field(name) {
  if (name === "__name__") return "path";
  need(/^[A-Za-z]{1,30}$/.test(name));
  return `json_extract(data,'$.${name}')`;
}
const value = (v) => { need(typeof v === "string" || typeof v === "number" || typeof v === "boolean"); return typeof v === "boolean" ? Number(v) : v; };

function build(path, q) {
  const where = ["col = ?"], binds = [path];
  for (const [f, op, v] of q.where || []) {
    need(OPS[op] && f !== "__name__");
    where.push(`${field(f)} ${OPS[op]} ?`);
    binds.push(value(v));
  }
  const [by = "__name__", dir] = q.order || [];
  const column = field(by);
  const desc = dir === "desc";
  const dirSql = desc ? "DESC" : "ASC", cmp = desc ? "<" : ">";
  if (Array.isArray(q.after)) {
    // المؤشر [القيمة، المعرف]: لا تضيع طلبيتان لهما نفس الوقت
    need(q.after.length === 2 && by !== "__name__");
    where.push(`(${column} ${cmp} ? OR (${column} = ? AND path ${cmp} ?))`);
    binds.push(value(q.after[0]), value(q.after[0]), path + "/" + value(q.after[1]));
  } else if (q.after !== undefined) {
    where.push(`${column} ${cmp} ?`);
    binds.push(by === "__name__" ? path + "/" + value(q.after) : value(q.after));
  }
  return { where: where.join(" AND "), binds, order: by === "__name__" ? `path ${dirSql}` : `${column} ${dirSql}, path ${dirSql}` };
}

export async function rows(db, user, path, q = {}) {
  user = verified(user);
  const s = parsePath(path, "col");
  need(canList(user, s, q.where || []));
  if (s[2] === "trash") await purge(db, "=", path, Date.now());
  const b = build(path, q);
  const limit = int(q.limit) && q.limit > 0 ? Math.min(q.limit, 500) : 500;
  const { results } = await db.prepare(`SELECT path, data FROM docs WHERE ${b.where} ORDER BY ${b.order} LIMIT ?`)
    .bind(...b.binds, limit).all();
  return results.map((r) => ({ id: r.path.slice(path.length + 1), raw: r.data }));
}

export async function list(db, user, path, q = {}) {
  return (await rows(db, user, path, q)).map((r) => ({ id: r.id, data: JSON.parse(r.raw) }));
}

// نفس list لكن النتيجة نص JSON جاهز: البيانات مخزنة JSON فلا داعي لفكها
export async function listJSON(db, user, path, q = {}) {
  return "[" + (await rows(db, user, path, q)).map((r) => `{"id":${JSON.stringify(r.id)},"data":${r.raw}}`).join(",") + "]";
}

export async function count(db, user, path, q = {}) {
  user = verified(user);
  need(canList(user, parsePath(path, "col"), q.where || []));
  const b = build(path, q);
  const row = await db.prepare(`SELECT count(*) AS n FROM docs WHERE ${b.where}`).bind(...b.binds).first();
  return row.n;
}

/* ---------- الكتابة ---------- */

const validStore = (d) => str(d.name, 60) && str(d.phone, 15) && int(d.wilaya) && d.wilaya >= 1 && d.wilaya <= 69;

const choices = (v) => v === undefined || (Array.isArray(v) && v.length <= 20 && new Set(v).size === v.length &&
  v.every((x) => typeof x === "string" && x.trim() === x && x.length >= 1 && x.length <= 30));
const validOffers = (v) => v === undefined || (Array.isArray(v) && v.length <= 9 && new Set(v.map((o) => o?.qty)).size === v.length &&
  v.every((o) => isMap(o) && only(o, ["qty", "price", "free"]) && (o.free === undefined || o.free === true) && int(o.qty) && o.qty >= 2 && o.qty <= 10 && int(o.price) && o.price > 0));
const validCoupon = (d) => only(d, ["percent", "amount", "active"]) && typeof d.active === "boolean" &&
  (d.amount === undefined ? int(d.percent) && d.percent >= 1 && d.percent <= 90
    : d.percent === undefined && int(d.amount) && d.amount >= 1 && d.amount <= 1000000);

const validProduct = (d) =>
  only(d, ["name", "price", "sale", "description", "image", "type", "bump", "bumpPrice", "video", "colors", "sizes", "offers"]) &&
  choices(d.colors) && choices(d.sizes) && validOffers(d.offers) &&
  str(d.name, 100) && int(d.price) && d.price > 0 && int(d.sale) && d.sale >= 0 && d.sale < d.price &&
  str(d.description, 2000) && str(d.image, 90000) && str(d.video ?? "", 500) && str(d.bump ?? "", 40) &&
  int(d.bumpPrice ?? 0) && (d.bumpPrice ?? 0) >= 0 && ["physical", "digital"].includes(d.type);

const validGallery = (v) => v === undefined || (typeof v === "string" && v.split("\n").filter(Boolean).every((l) => GALLERY_LINE.test(l)));

// إعدادات المتجر العامة: أنواع وأحجام محدودة
const entries = (v, max) => isMap(v) && Object.keys(v).length <= max;
const validConfig = (name, d) => {
  if (name === "design") return entries(d, 60) && Object.values(d).every((v) => str(v, 2000));
  if (name === "pixels") return only(d, ["facebook", "tiktok", "snap", "fbOnConfirm", "ttOnConfirm"]) &&
    Object.values(d).every((v) => typeof v === "boolean" || str(v, 100));
  if (name === "rates") return only(d, ["home", "desk"]) && Object.values(d).every((m) => entries(m, 69) &&
    Object.entries(m).every(([k, v]) => /^([1-9]|[1-6][0-9])$/.test(k) && int(v) && v >= 0 && v <= 1000000));
  return false;
};

// الأسعار السابقة تبقى مقبولة 10 دقائق، حتى لا تُرفض طلبية زبون فتح الصفحة قبل التغيير
async function recent(read, path, now) {
  return ((await read(path))?.v || []).filter((x) => x.at > now - OLD_MS);
}

async function validOrder(read, uid, d, now) {
  need(only(d, ["productId", "productName", "qty", "unitPrice", "fee", "total", "type", "wilaya", "commune", "name", "phone", "status", "createdAt", "coupon", "discount", "bumpName", "bumpPrice", "color", "size", "freeFee"]));
  need(d.status === "new" && int(d.qty) && d.qty >= 1 && d.qty <= 10 && int(d.wilaya));
  need(str(d.name, 60) && str(d.commune, 60) && typeof d.phone === "string" && validPhone(d.phone));
  need(str(d.productId, 40) && !d.productId.includes("/"));
  const base = `stores/${uid}`;
  const store = await read(base);
  need(store && store.active !== false);
  const p = await read(`${base}/products/${d.productId}`);
  need(p);
  const discount = d.discount ?? 0, bumpPrice = d.bumpPrice ?? 0;
  need(int(d.fee) && d.fee >= 0 && int(d.unitPrice) && int(d.total) && int(discount) && int(bumpPrice));
  let coupon = null;
  if ((d.coupon ?? "") !== "") {
    need(typeof d.coupon === "string" && /^[A-Z0-9]{3,20}$/.test(d.coupon));
    const c = await read(`${base}/coupons/${d.coupon}`);
    need(c && c.active === true && validCoupon(c));
    coupon = c;
  }
  const chosen = (list, v) => (list.length ? list.includes(v) : (v ?? "") === "");
  // خانة أخفاها التاجر في صفحة الهبوط لا تُطلب من الزبون
  const page = await read(`${base}/pages/${d.productId}`);
  const picked = (hidden, list, v) => (hidden === "1" && v === undefined) || chosen(list, v);
  const matches = async (v) => {
    if (d.unitPrice !== v.unit || d.productName !== v.name) return false;
    if (!picked(page?.hideColor, v.colors || [], d.color) || !picked(page?.hideSize, v.sizes || [], d.size)) return false;
    // المجموع يحسبه السيرفر: عرض الكمية ثم القسيمة
    const subtotal = subtotalOf(v.unit, v.offers, d.qty);
    if (discount !== discountOf(coupon, subtotal) || d.total !== subtotal - discount + bumpPrice + d.fee) return false;
    if ((d.bumpName ?? "") === "") return bumpPrice === 0;
    if (!(v.bump && bumpPrice > 0 && bumpPrice === v.bumpPrice)) return false;
    if ((await read(`${base}/products/${v.bump}`))?.name === d.bumpName) return true;
    return (await recent(read, `${base}/history/${v.bump}`, now)).some((x) => x.name === d.bumpName);
  };
  let priced = (await matches(snapshotOf(p))) && snapshotOf(p);
  if (!priced) for (const v of await recent(read, `${base}/history/${d.productId}`, now)) if (await matches(v)) { priced = v; break; }
  need(priced);
  // توصيل مجاني مع العرض: الزبون يدفع 0 ونحفظ سعر التوصيل الحقيقي في freeFee لحساب الربح
  const free = p.type !== "digital" && offerFor(priced.offers, d.qty)?.free === true;
  need(free ? d.fee === 0 : d.freeFee === undefined);
  if (p.type === "digital") need(d.type === "digital" && d.fee === 0 && d.wilaya === 0 && d.commune === "");
  else {
    need(["home", "desk"].includes(d.type) && d.wilaya >= 1 && d.wilaya <= 69);
    const fee = (r) => r?.[d.type]?.[String(d.wilaya)] === (free ? d.freeFee : d.fee);
    need(fee(await read(`${base}/config/rates`)) || (await recent(read, `${base}/history/rates`, now)).some(fee));
  }
}

const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// دمج: نغير الحقول المرسلة فقط، فلا يمسح جهاز ما عدله جهاز آخر
function merge(target, patch, now) {
  const out = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    if (k === "__proto__") continue;
    if (v?.__del === true) delete out[k];
    else if (v?.__ts === true) out[k] = now;
    else out[k] = isMap(v) ? merge(isMap(out[k]) ? out[k] : {}, v, now) : v;
  }
  return out;
}

// يحسب الوثيقة بعد التعديل، ويبدل العلامات الخاصة (وقت الخادم، حذف حقل)
function apply(before, w, now) {
  if (w.type === "delete") return null;
  need(isMap(w.data));
  if (w.type === "update" && !before) throw new DbError("not-found");
  if (w.type === "create" && before) throw new DbError("already-exists");
  for (const k of Object.keys(w.data)) need(/^[^.$'"]{1,60}$/.test(k));
  let out;
  if (w.type === "merge") out = merge(before || {}, w.data, now);
  else {
    out = w.type === "update" ? { ...before } : {};
    for (const [k, v] of Object.entries(w.data)) {
      if (v && v.__del === true) delete out[k];
      else out[k] = v && v.__ts === true ? now : v;
    }
  }
  need(JSON.stringify(out).length <= 200000);
  return out;
}

async function authorize(read, user, w, all, now) {
  const s = w.seg, [a, id, sub, sid] = s, { before, after } = w;
  const owner = user?.uid === id;
  const after_ = (path) => { const x = all.find((y) => y.path === path); return x ? x.after : read(path); };

  if (a === "platform") return need(isAdmin(user) && s.length === 2);

  if (a === "payments" && s.length === 2) {
    if (!before && after) {
      return need(user && only(after, ["uid", "store", "plan", "reference", "status", "createdAt"]) &&
        after.uid === user.uid && after.status === "pending" && str(after.reference, 60) && str(after.store, 60) && str(after.plan, 30));
    }
    return need(before && after && isAdmin(user) && changed(before, after).every((k) => k === "status"));
  }

  if (a === "slugs" && s.length === 2) {
    need(user && !before && after && /^[a-z0-9-]{3,30}$/.test(id) && only(after, ["uid"]) && after.uid === user.uid);
    return need((await after_(`stores/${user.uid}`))?.slug === id);
  }

  if (a === "orderLocks" && s.length === 2) {
    // يُقبل فقط مع طلبية لنفس المتجر ونفس الرقم
    return need(after && all.some((o) => o.newOrder && `${o.seg[1]}_${o.after.phone}` === id));
  }

  need(a === "stores" && after !== undefined);

  if (s.length === 2) {
    need(after);
    const slugOk = async () => (await after_(`slugs/${after.slug}`))?.uid === id;
    if (!before) {
      return need(owner && only(after, ["name", "phone", "wilaya", "slug", "active", "createdAt"]) &&
        validStore(after) && after.active === true && await slugOk());
    }
    const keys = changed(before, after);
    if (owner && keys.every((k) => ["name", "phone", "wilaya", "slug"].includes(k)) && validStore(after) &&
      (!("slug" in before) || after.slug === before.slug) && await slugOk()) return;
    return need(isAdmin(user) && keys.every((k) => ["active", "plan", "planUntil"].includes(k)) && typeof after.active === "boolean");
  }

  if (w.newOrder && !owner) return validOrder(read, id, after, now);

  if (sub === "carts" && s.length === 4 && !owner) {
    if (!after) return need(all.some((o) => o.newOrder && o.seg[1] === id && o.after.phone === sid));
    need(PHONE.test(sid) && only(after, ["name", "phone", "productId", "productName", "updatedAt"]) && after.phone === sid &&
      str(after.name, 60) && str(after.productId, 40) && str(after.productName, 100) && after.updatedAt === now);
    return need(await read(`stores/${id}`));
  }

  // الباقي: صاحب المتجر وحده
  need(owner);
  if (sub === "orders") return ownerOrder(read, w, all);
  if (sub === "coupons" && s.length === 4 && after) need(validCoupon(after));
  if (sub === "products" && s.length === 4 && after) need(validProduct(after));
  if (sub === "pages" && after) need(validGallery(after.gallery));
  if (sub === "config" && after) need(s.length === 4 && validConfig(sid, after));
  // وقت الحذف يضعه الخادم فقط، حتى لا تُمدد المهلة
  if (sub === "trash" && after) {
    need(s.length === 4 && after.deletedAt === now && TRASHABLE.includes(after.kind));
    // طلبية في السلة = نسخة طبق الأصل من طلبية تُحذف في نفس العملية، فلا تُزور عند الاسترجاع
    if (after.kind === "orders" || sid.startsWith("orders_")) {
      const x = all.find((y) => y.path === `stores/${id}/orders/${after.ref}`);
      need(after.kind === "orders" && sid === `orders_${after.ref}` && x && !x.after && same(x.before, after.item));
    }
  }
  if (sub === "trash" && before && after) deny();
}

const same = (a, b) => isMap(a) && isMap(b) && changed(a, b).length === 0;
// ما يغيره التاجر في طلبية موجودة: الحالة والإرسال فقط. الأسعار وبيانات الزبون ثابتة
const EDITABLE = ["status", "sending", "tracking", "courier"];
async function ownerOrder(read, w, all) {
  const [, uid, , sid] = w.seg, { before, after } = w;
  need(w.seg.length === 4);
  if (!after) return;
  if (!before) {
    // لا يُنشئ التاجر طلبيات: فقط يسترجعها من السلة كما كانت
    const path = `stores/${uid}/trash/orders_${sid}`;
    return need(all.some((x) => x.path === path && !x.after) && same((await read(path))?.item, after));
  }
  const keys = changed(before, after);
  need(keys.every((k) => EDITABLE.includes(k)));
  if (keys.includes("status") && !MANUAL[before.status]?.includes(after.status)) throw new DbError("invalid-status");
  // رقم التتبع والشركة يُكتبان مرة واحدة
  for (const k of ["tracking", "courier"]) if (keys.includes(k)) need(before[k] === undefined && typeof after[k] === "string" && /^[^\n]{1,60}$/.test(after[k]));
  if (keys.includes("sending")) need(after.sending === undefined || (str(after.sending, 60) && !before.tracking));
}

// عند تغيير سعر أو اسم منتج أو أسعار التوصيل نحفظ القديم 10 دقائق
async function remember(read, w, now) {
  const [a, uid, sub, sid] = w.seg;
  if (a !== "stores" || !w.before || !w.after) return null;
  let old;
  if (sub === "products") {
    const before = snapshotOf(w.before);
    if (JSON.stringify(before) !== JSON.stringify(snapshotOf(w.after))) old = before;
  } else if (sub === "config" && sid === "rates" && JSON.stringify(w.before) !== JSON.stringify(w.after))
    old = { home: w.before.home || {}, desk: w.before.desk || {} };
  if (!old) return null;
  const col = `stores/${uid}/history`;
  const path = `${col}/${sid}`;
  const v = [{ ...old, at: now }, ...(await recent(read, path, now))].slice(0, 5);
  return { path, col, data: JSON.stringify({ at: now, v }) };
}

const upsert = (db, path, col, data) => db.prepare(
  "INSERT INTO docs (path, col, data) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET data = excluded.data"
).bind(path, col, data);

export async function commit(db, user, writes, now = Date.now(), ctx = {}) {
  const events = ctx.events || [];
  if (user && user.emailVerified !== true) throw new DbError("email-unverified");
  let who = null;
  need(Array.isArray(writes) && writes.length >= 1 && writes.length <= 10);
  const all = writes.map((w) => {
    need(["set", "update", "delete", "merge", "create"].includes(w.type));
    return { ...w, seg: parsePath(w.path, "doc") };
  });
  need(new Set(all.map((w) => w.path)).size === all.length);

  // استعلام واحد لكل ما سنحتاجه
  const docs = new Map();
  const load = async (paths) => {
    const missing = [...new Set(paths)].filter((p) => !docs.has(p));
    if (!missing.length) return;
    (await readDocs(db, missing)).forEach((d, i) => docs.set(missing[i], d));
  };
  const read = async (path) => { await load([path]); return docs.get(path); };

  const wanted = [];
  for (const w of all) {
    const [a, uid, sub] = w.seg;
    // الأقفال وحذف السلة لا تحتاج قراءة
    if (a === "orderLocks" || (sub === "carts" && w.type === "delete")) continue;
    wanted.push(w.path);
    const d = w.data;
    if (sub === "orders" && user?.uid !== uid && typeof d?.productId === "string") {
      wanted.push(`stores/${uid}`, `stores/${uid}/products/${d.productId}`, `stores/${uid}/config/rates`);
      if (d.coupon) wanted.push(`stores/${uid}/coupons/${d.coupon}`);
    }
  }
  if (wanted.length) await load(wanted);

  for (const w of all) {
    w.before = docs.get(w.path) ?? null;
    w.after = apply(w.before, w, now);
    w.newOrder = w.seg.length === 4 && w.seg[0] === "stores" && w.seg[2] === "orders" && !w.before && !!w.after;
  }
  for (const w of all) await authorize(read, user, w, all, now);

  const mine = all.filter((x) => x.newOrder && user?.uid !== x.seg[1]);
  need(mine.length <= 1);
  const order = mine[0];
  if (order) {
    // مع طلبية الزبون لا يُقبل إلا القفل الشكلي وحذف سلته
    need(all.every((w) => w === order || w.seg[0] === "orderLocks" || (w.seg[2] === "carts" && w.seg[1] === order.seg[1] && w.type === "delete")));
    who = await attempt(db, order, ctx, now);
    // يُحفظان مع الطلبية حتى يستطيع التاجر الحظر
    order.after = { ...order.after, device: who.device, ip: who.ip };
    // فحص القواعد وحفظ الطلبية في معاملة واحدة (batch)، فلا يمر طلبان متزامنان
    const accepted = "EXISTS (SELECT 1 FROM docs WHERE path = ? AND json_extract(data,'$.ok') = 1)";
    const batch = [who.claim];
    for (const w of all) {
      if (w.seg[0] === "orderLocks") continue;
      if (w === order) batch.push(db.prepare(`INSERT INTO docs (path, col, data) SELECT ?, ?, ? WHERE ${accepted}`)
        .bind(w.path, w.seg.slice(0, -1).join("/"), JSON.stringify(w.after), who.path));
      else batch.push(db.prepare(`DELETE FROM docs WHERE path = ? AND ${accepted}`).bind(w.path, who.path));
    }
    const [claimed] = await db.batch(batch);
    if (claimed.meta.changes !== 1) {
      const code = await refusal(db, who);
      await review(db, who, code, now, events);
      throw new DbError(code);
    }
    await review(db, who, null, now, events);
    events.push({ type: "order", uid: order.seg[1], id: who.order, order: order.after });
    return;
  }

  const statements = [];
  for (const w of all) {
    if (w.seg[0] === "orderLocks") continue;
    const col = w.seg.slice(0, -1).join("/");
    const old = await remember(read, w, now);
    if (old) statements.push(upsert(db, old.path, old.col, old.data));
    const image = w.seg[2] === "products" && w.after && w.before?.image;
    if (publicId(image) && image !== w.after.image) statements.push(discard(db, image, now));
    // صور إشهار أزيلت من الصفحة
    if (w.seg[2] === "pages" && w.after && w.before?.gallery) {
      const kept = new Set(parseGallery(w.after.gallery).map((g) => g.url));
      for (const { url } of parseGallery(w.before.gallery)) if (!kept.has(url) && publicId(url)) statements.push(discard(db, url, now));
    }
    if (!w.after) statements.push(db.prepare("DELETE FROM docs WHERE path = ?").bind(w.path));
    else if (w.seg[0] === "slugs" || w.type === "create")
      // INSERT فقط: إذا حجزه غيرك تُلغى العملية كلها
      statements.push(db.prepare("INSERT INTO docs (path, col, data) VALUES (?, ?, ?)").bind(w.path, col, JSON.stringify(isSecret(w.path) ? await seal(w.after) : w.after)));
    else if (w.seg[2] === "orders" && w.before) {
      // نكتب الحقول المعدلة فقط، وبشرط أن الحالة لم تتغير في الأثناء (مزامنة أو جهاز آخر)
      const patch = Object.fromEntries(changed(w.before, w.after).map((k) => [k, w.after[k] === undefined ? null : w.after[k]]));
      const claim = typeof w.data?.sending === "string";
      const r = await db.prepare(
        `UPDATE docs SET data = json_patch(data, ?) WHERE path = ? AND json_extract(data,'$.status') IS ? AND json_extract(data,'$.tracking') IS ?` +
        (claim ? " AND json_extract(data,'$.sending') IS NULL" : "")
      ).bind(JSON.stringify(patch), w.path, w.before.status ?? null, w.before.tracking ?? null).run();
      // حجز الإرسال لشركة التوصيل مرة واحدة فقط
      if (r.meta.changes !== 1) throw new DbError(claim ? "already-sending" : "conflict");
    } else statements.push(upsert(db, w.path, col, JSON.stringify(isSecret(w.path) ? await seal(w.after) : w.after)));
  }
  if (statements.length) await db.batch(statements);
  for (const col of new Set(all.filter((w) => w.seg[2] === "trash").map((w) => w.seg.slice(0, 3).join("/"))))
    await purge(db, "=", col, now);
}

// الكمية الخارجة من كل منتج: استعلام واحد بدل تحميل كل الطلبيات
export async function sold(db, user, path) {
  user = verified(user);
  const s = parsePath(path, "col");
  need(s.length === 3 && s[0] === "stores" && s[2] === "orders" && user?.uid === s[1]);
  const { results } = await db.prepare(
    `SELECT json_extract(data,'$.productId') AS id, json_extract(data,'$.bumpName') AS bump,
       sum(json_extract(data,'$.qty')) AS qty, count(*) AS n
     FROM docs WHERE col = ? AND json_extract(data,'$.status') IN ('confirmed','shipping','delivered') GROUP BY 1, 2`
  ).bind(path).all();
  return results;
}

// تنظيف كل ساعة: أقفال قديمة، أسعار سابقة، سلات متروكة، محذوفات منتهية
export async function cleanup(db, now = Date.now()) {
  const run = (sql, ...a) => db.prepare(sql).bind(...a).run();
  await run("DELETE FROM docs WHERE col = 'orderLocks' AND json_extract(data,'$.at') < ?", now - LOCK_MS);
  const inStores = "DELETE FROM docs WHERE col >= 'stores/' AND col < 'stores0' AND col LIKE ? AND json_extract(data,?) < ?";
  await run(inStores, "stores/%/history", "$.at", now - OLD_MS);
  await run(inStores, "stores/%/carts", "$.updatedAt", now - CART_MS);
  await purge(db, "LIKE", "stores/%/trash", now);
  await run("DELETE FROM docs WHERE col >= 'attempts/' AND col < 'attempts0' AND json_extract(data,'$.at') < ?", now - KEEP_MS);
  await run("DELETE FROM docs WHERE col = 'capi' AND json_extract(data,'$.at') < ?", now - 7 * KEEP_MS);
  await run("DELETE FROM docs WHERE col = 'alerts' AND json_extract(data,'$.at') < ?", now - LOCK_MS);
  await run("DELETE FROM docs WHERE col = 'hits' AND json_extract(data,'$.until') < ?", now);
}
