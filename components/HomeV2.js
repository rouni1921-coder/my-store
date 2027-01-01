"use client";
import { useEffect, useState } from "react";
import { db, collection, doc, getCountFromServer, getDoc, getDocs } from "../lib/data";
import { ordersSince } from "../lib/loadOrders";
import { periodStart } from "../lib/report";
import { homeStats } from "../lib/homeStats";
import { readCache, writeCache } from "../lib/cache";
import { useReturn } from "../lib/useReturn";
import Icon from "./Icon";
import Skeleton from "./Skeleton";
import HomeView from "./HomeView";

export default function HomeV2({ uid, store, go }) {
  const key = uid + ":home2";
  const [data, setData] = useState(() => readCache(key));
  const [error, setError] = useState("");

  function load() {
    const cached = readCache(key);
    if (cached && Date.now() - cached.at < 180000) return;
    Promise.all([
      ordersSince(uid, periodStart(14)),
      getDocs(collection(db, "stores", uid, "products")),
      getDoc(doc(db, "stores", uid, "private", "finance")),
      getCountFromServer(collection(db, "stores", uid, "products")),
    ]).then(([o, p, f, n]) => {
      const stats = homeStats(o.orders, p.docs.map((d) => ({ id: d.id, ...d.data() })), f.data() || {});
      const l = stats.last;
      stats.last = l && { name: l.name, phone: l.phone, total: l.total, status: l.status, at: l.at };
      const next = { ...stats, products: n.data().count, at: Date.now() };
      writeCache(key, next, false);
      setData(next);
      setError("");
    }).catch((e) => setError("تعذر التحميل: " + e.code));
  }
  useEffect(() => { load(); }, [uid]);
  useReturn(() => load());

  if (!data) return error ? <p className="text-red-600">{error}</p> : <Skeleton rows={4} />;
  return <HomeView data={data} store={store} go={go} Icon={Icon} />;
}
