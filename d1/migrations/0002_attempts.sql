-- سجل المحاولات يُقرأ حسب الوقت
CREATE INDEX IF NOT EXISTS docs_at ON docs(col, json_extract(data,'$.at'));
