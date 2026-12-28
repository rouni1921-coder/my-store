// الروابط القديمة ?p= تحول إلى صفحة المنتج المخزنة مؤقتاً
export default {
  async redirects() {
    return [{
      source: "/s/:slug",
      has: [{ type: "query", key: "p", value: "(?<id>[A-Za-z0-9_-]+)" }],
      destination: "/s/:slug/p/:id",
      permanent: false,
    }];
  },
};
