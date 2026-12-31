// قراءة حالة الطرد من شركة التوصيل. لا نغير الحالة إلا إذا كان رد الشركة واضحاً
import { couriers, isLinked } from "./couriers.mjs";
import { auth, base, call } from "./ship.mjs";

const key = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const set = (words) => new Set(words.split(" "));

// أسماء الحالات بالفرنسية (Yalidine و Procolis/ZR)
const FR_DELIVERED = set("livre livree encaisse encaissee livrenonencaisse");
const FR_CANCELLED = set("annule annulee supprime supprimee");
const FR_MOVING = set("expedie expediee centre enlocalisation verswilaya recuawilaya enattenteduclient sortienlivraison sortieenlivraison enlivraison enattente enalerte tentativeechouee alerteresolue ramasse transfert bloque debloque transit auhub verslehub");
export function french(label) {
  const k = key(label);
  if (FR_DELIVERED.has(k)) return "delivered";
  if (FR_CANCELLED.has(k)) return "cancelled";
  if (k.startsWith("retour") || k === "echangeechoue" || k === "colisabandonne") return "returned";
  if (FR_MOVING.has(k)) return "shipping";
  return null;
}
const NOEST = {
  delivered: set("livre livred verssementadmincust validationreceptioncashbypartener echangevalide echangevalidbyhub"),
  returned: set("returnaskedbycustomer returnaskedbyhub retourdispatchedtopartenaires returndispatchedtopartenaire colisretourtransmittopartner livraisonechouerecu returnvalidatedbypartener returndispatchedtowarehouse"),
  shipping: set("validationcollectcolis validationreceptionadmin validationreception fdractivated senttoredispatch nouveltentativeaskedbycustomer returnredispatchedtolivraison pickedup"),
  cancelled: set("asktodeletebyadmin asktodeletebyhub"),
};
const ECOTRACK = {
  delivered: set("livred encaissed payed livrenonencaisse encaissenonpaye paiementsprets payeetarchive"),
  returned: set("returnasked returnintransit returnreceived retourchezlivreur retourtransitentrepot retourentraitement retourrecu retourarchive"),
  shipping: set("picked acceptedbycarrier dispatchedtodriver attemptdelivery vershub enhub verswilaya enlivraison suspendu"),
  cancelled: set(""),
};
const table = (t, k) => Object.keys(t).find((s) => t[s].has(key(k))) || null;
const MAYSTRO = { 8: "shipping", 9: "shipping", 15: "shipping", 22: "shipping", 31: "shipping", 32: "shipping", 42: "shipping", 41: "delivered", 50: "cancelled", 10: "returned", 51: "returned", 52: "returned", 53: "returned" };

const time = (v) => Date.parse(String(v || "").replace(" ", "T")) || 0;
const byTime = (a, b) => a.t - b.t;
// آخر حدث له معنى (الملاحظات وتعديل السعر لا تغير الحالة)
function result(events) {
  const list = events.sort(byTime);
  const status = [...list].reverse().find((e) => e.status)?.status || null;
  const place = [...list].reverse().find((e) => e.place)?.place || "";
  return { status, place, label: list.at(-1)?.label || "", events: list.slice(-15).map(({ label, place, at }) => ({ label, place, at })) };
}
const str = (v) => (typeof v === "string" ? v.slice(0, 80) : "");
const event = (label, status, at, place) => ({ label: str(label), status, at: str(at), t: time(at), place: str(place) });

async function json(url, headers, body) {
  const res = await call(url, headers, body);
  if (res.status === 401 || res.status === 403) throw new Error("keys");
  if (!res.ok) throw new Error("http " + res.status);
  return res.json();
}

export async function track(name, keys, tracking) {
  const company = Object.hasOwn(couriers, name) ? couriers[name] : null;
  if (!company || !isLinked({ [name]: keys }, name)) throw new Error("keys");
  const url = base(company, keys), headers = auth[company.api](keys), id = encodeURIComponent(tracking);
  if (company.api === "yalidine") {
    const d = await json(`${url}/v1/histories/${id}`, headers);
    return result((d.data || []).map((h) => event(h.status, french(h.status), h.date_status, [h.center_name || h.commune_name, h.wilaya_name].filter(Boolean).join("، "))));
  }
  if (company.api === "noest") {
    const d = await json(`${url}/get/trackings/info`, headers, { api_token: keys.token, user_guid: keys.id, trackings: [tracking] });
    return result(Object.values(d?.[tracking]?.activity || {}).map((a) => event(a.event || a.event_key, table(NOEST, a.event_key), a.date, a.name)));
  }
  if (company.api === "ecotrack") {
    const d = await json(`${url}/api/v1/get/tracking/info?tracking=${id}`, headers);
    const found = result(Object.values(d?.activity || {}).map((a) => event(a.status, table(ECOTRACK, a.status), `${a.date} ${a.time || "00:00:00"}`, a.station || a.scanLocation)));
    return { ...found, place: str(d?.currentStation) || found.place };
  }
  if (company.api === "procolis") {
    const d = await json(`${url}/lire`, headers, { Colis: [{ Tracking: tracking }] });
    const c = d?.Colis?.find((x) => x.Tracking === tracking);
    if (!c) return result([]);
    const label = c.Situation || c.Statut || "";
    return result([event(label, french(label), c.DateH_Action, c.Wilaya || c.Commune)]);
  }
  const d = await json(`${url}/stores/orders/?display_id=${id}`, headers);
  const o = (d?.list?.results || d?.results || []).find((x) => String(x.display_id) === tracking || String(x.tracking) === tracking);
  if (!o) return result([]);
  return result([event("Maystro " + o.status, MAYSTRO[o.status] || null, o.updated_at, [o.commune_name, o.wilaya].filter(Boolean).join("، "))]);
}
