-- كل وثيقة سطر واحد (نفس مسارات Firestore)
CREATE TABLE IF NOT EXISTS docs (path TEXT PRIMARY KEY, col TEXT NOT NULL, data TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS docs_col ON docs(col, path);
CREATE INDEX IF NOT EXISTS docs_created ON docs(col, json_extract(data,'$.createdAt'));
CREATE INDEX IF NOT EXISTS docs_updated ON docs(col, json_extract(data,'$.updatedAt'));
CREATE INDEX IF NOT EXISTS docs_name ON docs(col, json_extract(data,'$.name'));
CREATE INDEX IF NOT EXISTS docs_status ON docs(col, json_extract(data,'$.status'));
CREATE INDEX IF NOT EXISTS docs_phone ON docs(col, json_extract(data,'$.phone'));
