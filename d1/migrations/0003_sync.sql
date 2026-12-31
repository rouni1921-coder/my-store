-- الطلبيات التي تنتظر المزامنة مع شركة التوصيل (فهرس جزئي صغير)
CREATE INDEX IF NOT EXISTS docs_sync ON docs(coalesce(json_extract(data,'$.syncedAt'), 0))
  WHERE json_extract(data,'$.tracking') IS NOT NULL AND json_extract(data,'$.status') IN ('new','confirmed','shipping');
