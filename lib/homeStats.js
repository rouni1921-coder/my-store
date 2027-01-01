// أرقام الرئيسية الجديدة: آخر 7 أيام مقارنة بالسبعة قبلها. دالة صافية
import { periodStart, report } from "./report.js";

const DAY = 86400000;

// null حين لا توجد فترة سابقة نقارن بها
export const change = (now, before) => (before ? Math.round(((now - before) / Math.abs(before)) * 1000) / 10 : null);

export function homeStats(orders, products, finance, now = Date.now()) {
  const from = periodStart(7, now);
  const current = orders.filter((o) => o.at >= from);
  const previous = orders.filter((o) => o.at < from);
  const net = report(current, products, finance, 7, now).net;
  const before = report(previous, products, finance, 7, now - 7 * DAY).net;
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = from + i * DAY;
    const list = current.filter((o) => o.at >= start && o.at < start + DAY);
    return { at: start, value: report(list, products, finance, 1, start + DAY / 2).net };
  });
  const customers = (list) => new Set(list.map((o) => o.phone)).size;
  return {
    net, netChange: change(net, before), days,
    orders: current.length, ordersChange: change(current.length, previous.length),
    customers: customers(current), customersChange: change(customers(current), customers(previous)),
    last: orders.reduce((a, b) => (!a || b.at > a.at ? b : a), null),
  };
}
