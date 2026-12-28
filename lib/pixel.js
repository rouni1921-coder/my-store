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

// أسماء حدث الشراء تختلف بين المنصتين
export function track(event, data) {
  window.fbq?.("track", event, data);
  window.ttq?.track(event === "Purchase" ? "CompletePayment" : event, data);
}
