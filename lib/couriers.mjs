// فهرس شركات التوصيل: يستعمله المتصفح والسيرفر معاً. العناوين ثابتة هنا ولا تأتي من المستخدم.
const yalidine = (url) => ({ api: "yalidine", url, fields: [["id", "API ID"], ["token", "API Token"]], desk: true });
const procolis = () => ({ api: "procolis", url: "https://procolis.com/api_v1", fields: [["id", "Key"], ["token", "Token"]] });
const ecotrack = (url) => ({ api: "ecotrack", url, fields: [["token", "API Token"]] });
const eco = (sub) => ecotrack(`https://${sub}.ecotrack.dz`);

export const couriers = {
  Yalidine: yalidine("https://api.yalidine.app"),
  Guepex: yalidine("https://api.guepex.app"),
  Yalitec: yalidine("https://api.yalitec.me"),
  "ZR Express": procolis(),
  Procolis: procolis(),
  "Flash Delivery": procolis(),
  "Abex Express": procolis(),
  "Leopard Express": procolis(),
  "Colilog Express": procolis(),
  NOEST: { api: "noest", url: "https://app.noest-dz.com/api/public", fields: [["id", "User GUID"], ["token", "API Token"]], desk: true },
  Maystro: { api: "maystro", url: "https://backend.maystro-delivery.com/api", fields: [["token", "API Token"]], beta: true },
  DHD: eco("dhd"),
  "Anderson Delivery": eco("anderson"),
  "World Express": eco("worldexpress"),
  "Conexlog (UPS)": ecotrack("https://app.conexlog-dz.com"),
  "Rocket Delivery": eco("rocket"),
  "MSM Go": eco("msmgo"),
  "Rex Livraison": eco("rex"),
  "RB Livraison": eco("rblivraison"),
  "Speed Delivery": eco("speeddelivery"),
  GOLIVRI: eco("golivri"),
  "Coyote Express": eco("coyoteexpressdz"),
  Areex: eco("areex"),
  "BA Consult": eco("bacexpress"),
  Packers: eco("packers"),
  "48Hr Livraison": eco("48hr"),
  Prest: eco("prest"),
  "Salva Delivery": eco("salvadelivery"),
  Distazero: eco("distazero"),
  TSL: eco("tsl"),
  // أي شركة Ecotrack أخرى: يكتب التاجر اسم نطاقها
  Ecotrack: { api: "ecotrack", fields: [["domain", "اسم النطاق: xxxx من xxxx.ecotrack.dz"], ["token", "API Token"]] },
};

const ecoNames = Object.keys(couriers).filter((n) => couriers[n].api === "ecotrack");
const own = ["DHD", "Anderson Delivery", "World Express", "Conexlog (UPS)"];

// الشركات العشر الظاهرة: [الاسم، لون الشارة، العائلة]
export const top = [
  ["Yalidine", "#dc2626", ["Yalidine", "Guepex", "Yalitec"]],
  ["ZR Express", "#2563eb"],
  ["NOEST", "#ea580c"],
  ["Maystro", "#0891b2"],
  ["Ecotrack", "#16a34a", ecoNames.filter((n) => !own.includes(n))],
  ["DHD", "#ca8a04"],
  ["Anderson Delivery", "#7c3aed"],
  ["World Express", "#0f766e"],
  ["Conexlog (UPS)", "#78350f"],
  ["Procolis", "#be185d", ["Procolis", "Flash Delivery", "Abex Express", "Leopard Express", "Colilog Express"]],
];

export const isLinked = (keys, name) => Boolean(couriers[name]?.fields.every(([f]) => keys?.[name]?.[f]));
