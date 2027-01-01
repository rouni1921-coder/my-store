// حساب التقارير من الطلبيات: دالة صافية بلا قاعدة بيانات
export const STATUS = [
  ["new", "جديدة", "#94a3b8"],
  ["confirmed", "مؤكدة", "#f59e0b"],
  ["shipping", "في الطريق", "#3b82f6"],
  ["delivered", "مسلّمة", "#10b981"],
  ["returned", "مرتجعة (روتور)", "#ef4444"],
  ["cancelled", "ملغاة", "#475569"],
];
const DAY = 86400000;

export function periodStart(days, now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime() - (days - 1) * DAY;
}

// التوصيل يذهب للشركة، ولو كان مجانياً للزبون فيدفعه التاجر
const revenue = (o) => o.total - (o.fee || 0) - (o.freeFee || 0);

export function report(orders, products, finance, days, now = Date.now()) {
  const from = periodStart(days, now);
  const list = orders.filter((o) => o.at >= from);
  const items = finance.items || {};
  const byName = Object.fromEntries(products.map((p) => [p.name, p.id]));
  const rows = {};
  const row = (name) => (rows[name] ||= { name, sold: 0, profit: 0, returned: 0 });
  const status = Object.fromEntries(STATUS.map(([k]) => [k, 0]));
  const hours = Array(6).fill(0);
  const buckets = days === 1 ? 6 : days === 7 ? 7 : 10;
  const size = (days * DAY) / buckets;
  const trend = Array.from({ length: buckets }, (_, i) => ({ at: from + i * size, value: 0 }));
  let sales = 0, pending = 0, cost = 0, returned = 0, missing = 0;

  for (const o of list) {
    status[o.status] = (status[o.status] || 0) + 1;
    if (o.status !== "cancelled") hours[Math.floor(new Date(o.at).getHours() / 4)]++;
    const money = revenue(o);
    if (["confirmed", "shipping", "delivered"].includes(o.status))
      trend[Math.min(buckets - 1, Math.floor((o.at - from) / size))].value += money;
    if (o.status === "confirmed" || o.status === "shipping") pending += money;
    if (o.status === "returned") {
      returned++;
      row(o.productName).returned += o.qty;
    }
    if (o.status !== "delivered") continue;
    sales += money;
    const bumpId = o.bumpName ? byName[o.bumpName] : null;
    const unit = items[o.productId]?.cost;
    const bumpUnit = o.bumpName ? items[bumpId]?.cost : 0;
    if (unit === undefined || bumpUnit === undefined) { missing++; continue; }
    const c = unit * o.qty + (bumpUnit || 0);
    cost += c;
    const r = row(o.productName);
    r.sold += o.qty;
    r.profit += money - (o.bumpPrice || 0) - unit * o.qty;
    if (o.bumpName) {
      const b = row(o.bumpName);
      b.sold += 1;
      b.profit += (o.bumpPrice || 0) - bumpUnit;
    }
  }
  const returnLoss = returned * (finance.returnFee || 0);
  // الميزانية اليومية لها الأولوية على الشهرية
  const ads = finance.adsDaily ? finance.adsDaily * days : Math.round(((finance.ads || 0) * days) / 30);
  // التغليف يُدفع على كل طرد خرج، رجع أو تسلم
  const packaging = (finance.packaging || 0) * list.filter((o) => o.type !== "digital" && ["delivered", "returned"].includes(o.status)).length;
  // الطلبيات بلا سعر شراء لا تدخل في الربح حتى لا يظهر أكبر من الحقيقة
  const known = list.filter((o) => o.status === "delivered" &&
    items[o.productId]?.cost !== undefined && (!o.bumpName || items[byName[o.bumpName]]?.cost !== undefined))
    .reduce((s, o) => s + revenue(o), 0);
  const top = (key) => Object.values(rows).filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 5);
  return {
    total: list.length, sales, pending, cost, returnLoss, ads, packaging, missing,
    net: known - cost - returnLoss - ads - packaging,
    status, hours, trend, best: top("sold"), profitable: top("profit"), mostReturned: top("returned"),
  };
}

// الولايات: عدد الطلبيات والتسليم والروتور والربح، دون الملغاة والمنتجات الرقمية
export function wilayaReport(orders, products, finance, days, now = Date.now()) {
  const from = periodStart(days, now);
  const groups = new Map();
  let total = 0;
  for (const o of orders) {
    if (!o.wilaya || o.at < from || o.status === "cancelled" || o.type === "digital") continue;
    if (!groups.has(o.wilaya)) groups.set(o.wilaya, []);
    groups.get(o.wilaya).push(o);
    total++;
  }
  // الإعلانات لا تُعرف لكل ولاية فلا تُطرح هنا
  const noAds = { ...finance, ads: 0, adsDaily: 0 };
  const rows = {};
  for (const [code, list] of groups) {
    const r = report(list, products, noAds, days, now);
    rows[code] = { n: list.length, ok: r.status.delivered, back: r.status.returned, net: r.net, missing: r.missing };
  }
  return { total, rows };
}
