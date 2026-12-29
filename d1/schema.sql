-- قاعدة D1 لروني شوب. المبالغ بالدينار، والتواريخ بالملي ثانية.
CREATE TABLE IF NOT EXISTS platform (id TEXT PRIMARY KEY, data TEXT NOT NULL DEFAULT '{}');

-- uid = معرف المستخدم من Firebase Auth
CREATE TABLE IF NOT EXISTS stores (
  uid TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  wilaya INTEGER NOT NULL CHECK (wilaya BETWEEN 1 AND 69),
  active INTEGER NOT NULL DEFAULT 1,
  plan TEXT,
  plan_until INTEGER,
  created_at INTEGER NOT NULL
);

-- rates / design / pixels / couriers (couriers سرية: للمالك فقط)
CREATE TABLE IF NOT EXISTS store_config (
  uid TEXT NOT NULL REFERENCES stores(uid),
  key TEXT NOT NULL CHECK (key IN ('rates','design','pixels','couriers')),
  data TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (uid, key)
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL REFERENCES stores(uid),
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price > 0),
  sale INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  video TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('physical','digital')),
  bump TEXT NOT NULL DEFAULT '',
  bump_price INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS products_store ON products(uid, name);

CREATE TABLE IF NOT EXISTS pages (
  uid TEXT NOT NULL REFERENCES stores(uid),
  product_id TEXT NOT NULL,
  data TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (uid, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL REFERENCES stores(uid),
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 10),
  unit_price INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  coupon TEXT NOT NULL DEFAULT '',
  bump_name TEXT NOT NULL DEFAULT '',
  bump_price INTEGER NOT NULL DEFAULT 0,
  fee INTEGER NOT NULL,
  total INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('home','desk','digital')),
  wilaya INTEGER NOT NULL,
  commune TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','shipping','cancelled')),
  sending TEXT,
  courier TEXT,
  tracking TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_store_date ON orders(uid, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_store_status ON orders(uid, status);

-- طلب واحد لكل رقم هاتف كل 10 دقائق
CREATE TABLE IF NOT EXISTS order_locks (uid TEXT NOT NULL, phone TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, phone));

CREATE TABLE IF NOT EXISTS carts (
  uid TEXT NOT NULL REFERENCES stores(uid),
  phone TEXT NOT NULL,
  name TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (uid, phone)
);
CREATE INDEX IF NOT EXISTS carts_store_date ON carts(uid, updated_at DESC);

CREATE TABLE IF NOT EXISTS coupons (
  uid TEXT NOT NULL REFERENCES stores(uid),
  code TEXT NOT NULL,
  percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100),
  active INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (uid, code)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  store TEXT NOT NULL,
  plan TEXT NOT NULL,
  reference TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS payments_status ON payments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_store ON payments(uid, created_at DESC);
