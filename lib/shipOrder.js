// إرسال طلبية واحدة: يستعمله زر الإرسال والإرسال التلقائي عند التأكيد
import { db, deleteField, doc, getDoc, runTransaction, updateDoc } from "./data";
import { auth } from "./firebase";
import { loadCommunes } from "./communes";
import { couriers, isLinked } from "./couriers.mjs";
import { variantText } from "./pricing.mjs";

export const loadCouriers = async (uid) => (await getDoc(doc(db, "stores", uid, "private", "couriers"))).data() || {};

export async function callShip(payload) {
  const res = await fetch("/api/ship", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await auth.currentUser.getIdToken()) },
    body: JSON.stringify(payload),
  });
  return res.json();
}

// ask = false في الإرسال التلقائي: لا نسأل التاجر عن شيء، بل نطلب منه الإرسال اليدوي
// يرجع { patch, message }
export async function shipOrder({ uid, store, order, courier, ask = true, keys: loaded }) {
  const ref = doc(db, "stores", uid, "orders", order.id);
  const keys = loaded || await loadCouriers(uid);
  if (!isLinked(keys, courier)) throw new Error("اربط " + courier + " أولاً من صفحة شركات التوصيل");

  const data = await loadCommunes();
  const found = data.c[order.wilaya]?.find((c) => c[0] === order.commune);
  let communeFr = found?.[1];
  let code58 = found?.[2];
  if (!found) {
    if (!ask) throw new Error("البلدية غير معروفة، أرسل الطلبية يدوياً");
    communeFr = prompt("اكتب البلدية بالفرنسية (" + order.commune + ")");
    code58 = data.c[order.wilaya]?.[0]?.[2];
    if (!communeFr) return {};
  }
  let desk = "";
  if (order.type === "desk" && couriers[courier].desk) {
    if (!ask) throw new Error("طلبية مكتب: أرسلها يدوياً لاختيار رمز المكتب");
    desk = prompt("رمز مكتب " + courier + " (تجده في حسابك عند الشركة)")?.trim();
    if (!desk) return {};
  }
  const fromCode = data.c[store.wilaya]?.[0]?.[2];

  // حجز الطلبية قبل الإرسال حتى لا تُرسل مرتين
  await runTransaction(db, async (t) => {
    const fresh = (await t.get(ref)).data();
    if (fresh.sending || fresh.tracking) throw new Error("هذه الطلبية أُرسلت أو قيد الإرسال، حدّث القائمة");
    t.update(ref, { sending: courier });
  });

  let result;
  try {
    result = await callShip({
      courier, keys: keys[courier], desk,
      order: {
        reference: order.id, name: order.name, phone: order.phone, total: order.total,
        product: order.productName + (variantText(order) ? " (" + variantText(order) + ")" : "") + " x" + order.qty + (order.bumpName ? " + " + order.bumpName : ""), stopDesk: order.type === "desk",
        wilaya: code58, wilayaName: data.fr[code58], fromWilayaName: data.fr[fromCode], commune: communeFr,
      },
    });
  } catch {
    result = { uncertain: true, error: "انقطع الاتصال. تفقد حسابك عند الشركة قبل إعادة الإرسال." };
  }

  if (result.tracking) {
    const patch = { tracking: result.tracking, courier, status: "shipping" };
    await updateDoc(ref, { ...patch, sending: deleteField() });
    return { patch: { ...patch, sending: null }, message: result.warning };
  }
  if (result.uncertain) return { patch: { sending: courier }, message: result.error };
  await updateDoc(ref, { sending: deleteField() });
  return { patch: { sending: null }, message: result.error };
}

export async function trackOrder(id) {
  const res = await fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (await auth.currentUser.getIdToken()) },
    body: JSON.stringify({ id }),
  });
  return res.json();
}
