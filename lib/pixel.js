export function startPixel(id) {
  if (!/^[0-9]{5,20}$/.test(id || "") || window.fbq) return;
  const fbq = (window.fbq = function () {
    fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
  });
  window._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", id);
  fbq("track", "PageView");
}

export function startTikTok(id) {
  if (!/^[A-Z0-9]{10,40}$/i.test(id || "") || window.ttq) return;
  window.TiktokAnalyticsObject = "ttq";
  const ttq = (window.ttq = []);
  for (const m of ["page", "track", "identify"]) ttq[m] = (...args) => ttq.push([m, ...args]);
  ttq._i = { [id]: [] };
  ttq._i[id]._u = "https://analytics.tiktok.com/i18n/pixel/events.js";
  ttq._t = { [id]: Date.now() };
  ttq._o = { [id]: {} };
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=" + id + "&lib=ttq";
  document.head.appendChild(script);
  ttq.page();
}

export function startSnap(id) {
  if (!/^[a-f0-9-]{20,50}$/i.test(id || "") || window.snaptr) return;
  const snaptr = (window.snaptr = function () {
    snaptr.handleRequest ? snaptr.handleRequest.apply(snaptr, arguments) : snaptr.queue.push(arguments);
  });
  snaptr.queue = [];
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://sc-static.net/scevent.min.js";
  document.head.appendChild(script);
  snaptr("init", id);
  snaptr("track", "PAGE_VIEW");
}

// نحتفظ بمعرف نقرة الإعلان: الرابط يتغير عند التنقل داخل المتجر
export function keepClickIds() {
  try {
    const q = new URLSearchParams(location.search);
    for (const k of ["fbclid", "ttclid"]) if (q.get(k)) sessionStorage.setItem(k, q.get(k).slice(0, 300));
  } catch {}
}

// أسماء الأحداث تختلف بين المنصات. id نفسه يرسله السيرفر فلا يُحسب الشراء مرتين.
// wait = منصات تنتظر تأكيد التاجر: ترسل لها الطلبية كـ Lead فقط
export function track(event, data, id, wait = {}) {
  const buy = event === "Purchase";
  const once = id && { eventID: id };
  if (buy && wait.facebook) window.fbq?.("track", "Lead", data);
  else window.fbq?.("track", event, data, once);
  if (buy && wait.tiktok) window.ttq?.track("SubmitForm", data);
  else window.ttq?.track(buy ? "CompletePayment" : event, data, id && { event_id: id });
  window.snaptr?.("track", buy ? "PURCHASE" : "VIEW_CONTENT", { price: data.value, currency: data.currency, ...(id && { transaction_id: id }) });
}
