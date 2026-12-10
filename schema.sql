-- ដេប៉ូតេលាចែទូច វាងក្រុង — SQLite schema
-- ឯកសារនេះត្រូវបាន server.js អានដោយស្វ័យប្រវត្តិពេលចាប់ផ្តើម (CREATE TABLE IF NOT EXISTS មិនលុបទិន្នន័យដែលមានរួចទេ)។
-- អាចបើក data/depot.db ដោយកម្មវិធី "DB Browser for SQLite" ដើម្បីមើលតារាងទាំងនេះ។

PRAGMA foreign_keys = ON;

-- ប្រភេទប្រេង (តម្លៃលក់ តម្លៃដើម ចំណុះធុង ស្តុកដើម)
CREATE TABLE IF NOT EXISTS fuels (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  price         REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
  cost          REAL NOT NULL DEFAULT 0 CHECK (cost >= 0),
  capacity      REAL NOT NULL DEFAULT 0 CHECK (capacity >= 0),
  opening_stock REAL NOT NULL DEFAULT 0 CHECK (opening_stock >= 0),
  lpt           REAL NOT NULL DEFAULT 1000     -- លីត្រក្នុងប្រេង ១ តោន (សម្រាប់បំលែងពេលទិញជាតោន)
);

-- គណនីអ្នកប្រើ (ពាក្យសម្ងាត់រក្សាទុកជា hash មិនមែនអក្សរដើមទេ)
CREATE TABLE IF NOT EXISTS users (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  username   TEXT NOT NULL UNIQUE COLLATE NOCASE,
  role       TEXT NOT NULL CHECK (role IN ('ម្ចាស់','អ្នកគ្រប់គ្រង','បុគ្គលិកលក់','គណនេយ្យករ')),
  active     INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  pages      TEXT,                       -- JSON array នៃទំព័រដែលអនុញ្ញាត; NULL = តាមតួនាទី
  algo       TEXT NOT NULL DEFAULT 'scrypt',
  salt       TEXT NOT NULL,
  hash       TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL
);

-- អ្នកផ្គត់ផ្គង់ និងអតិថិជន
CREATE TABLE IF NOT EXISTS suppliers (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  opening_debt REAL NOT NULL DEFAULT 0 CHECK (opening_debt >= 0)   -- បំណុលចាស់មុនប្រើប្រព័ន្ធ ជា $
);

CREATE TABLE IF NOT EXISTS customers (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  phone        TEXT NOT NULL DEFAULT '',
  kind         TEXT NOT NULL DEFAULT '',   -- ប្រភេទអតិថិជន៖ ប្រេងរាវ / ហ្គាស
  address      TEXT NOT NULL DEFAULT '',   -- អាសយដ្ឋាន
  plates       TEXT NOT NULL DEFAULT '',   -- ស្លាកលេខរថយន្តរបស់អតិថិជន (ច្រើនឡាន បំបែកដោយក្បៀស)
  sale_type    TEXT NOT NULL DEFAULT 'ដុំ' CHECK (sale_type IN ('ដុំ','រាយ')), -- ប្រភេទលក់ធម្មតារបស់អតិថិជន
  opening_debt REAL NOT NULL DEFAULT 0
);

-- ការលក់
CREATE TABLE IF NOT EXISTS sales (
  id          TEXT PRIMARY KEY,
  sale_date   TEXT NOT NULL,
  sale_type   TEXT NOT NULL CHECK (sale_type IN ('រាយ','ដុំ')),
  fuel_id     TEXT NOT NULL REFERENCES fuels(id),
  liters      REAL NOT NULL CHECK (liters > 0),
  unit_price  REAL NOT NULL CHECK (unit_price >= 0),
  pay_method  TEXT NOT NULL CHECK (pay_method IN ('cash','bank','debt')),
  customer_id TEXT REFERENCES customers(id),
  invoice     TEXT NOT NULL DEFAULT '',
  plate       TEXT NOT NULL DEFAULT '',   -- ស្លាកលេខរថយន្ត
  note        TEXT NOT NULL DEFAULT '',   -- ចំណាំ
  CHECK (pay_method <> 'debt' OR customer_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_fuel ON sales(fuel_id);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);

-- កុងទ័រ និងបិទវេន
CREATE TABLE IF NOT EXISTS meters (
  id            TEXT PRIMARY KEY,
  shift_date    TEXT NOT NULL,
  shift         TEXT NOT NULL,
  pump          INTEGER NOT NULL,
  fuel_id       TEXT NOT NULL REFERENCES fuels(id),
  open_reading  REAL NOT NULL CHECK (open_reading >= 0),
  close_reading REAL NOT NULL,
  cash_actual   REAL NOT NULL DEFAULT 0,
  unit_price    REAL NOT NULL DEFAULT 0,
  note          TEXT NOT NULL DEFAULT '',
  bank_actual   REAL,
  debt_actual   REAL,
  closed_time   TEXT NOT NULL DEFAULT '',
  CHECK (close_reading > open_reading)
);
CREATE INDEX IF NOT EXISTS idx_meters_date ON meters(shift_date);

-- កែសម្រួលស្តុក (+ ឬ −)
CREATE TABLE IF NOT EXISTS stock_adjustments (
  id       TEXT PRIMARY KEY,
  adj_date TEXT NOT NULL,
  fuel_id  TEXT NOT NULL REFERENCES fuels(id),
  liters   REAL NOT NULL CHECK (liters <> 0),
  note     TEXT NOT NULL DEFAULT ''
);

-- ការទិញចូល និងការបង់ប្រាក់អ្នកផ្គត់ផ្គង់
CREATE TABLE IF NOT EXISTS purchases (
  id          TEXT PRIMARY KEY,
  buy_date    TEXT NOT NULL,
  invoice     TEXT NOT NULL DEFAULT '',
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  fuel_id     TEXT NOT NULL REFERENCES fuels(id),
  liters      REAL NOT NULL CHECK (liters > 0),
  unit_cost   REAL NOT NULL CHECK (unit_cost >= 0),
  paid        REAL NOT NULL DEFAULT 0 CHECK (paid >= 0),
  tons        REAL NOT NULL DEFAULT 0,       -- បើទិញជាតោន៖ ចំនួនតោន (0 = ទិញជាលីត្រ)
  fx          REAL NOT NULL DEFAULT 0,       -- អត្រាប្តូរ ១ ដុល្លា = ? រៀល (0 = មិនបានកត់ត្រា)
  ton_price   REAL NOT NULL DEFAULT 0,       -- តម្លៃទិញក្នុង ១ តោន
  status      TEXT NOT NULL CHECK (status IN ('ទទួលរួច','បញ្ជាទិញ'))
);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(buy_date);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON purchases(supplier_id);

CREATE TABLE IF NOT EXISTS supplier_payments (
  id          TEXT PRIMARY KEY,
  pay_date    TEXT NOT NULL,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  amount      REAL NOT NULL CHECK (amount > 0),
  invoice     TEXT NOT NULL DEFAULT '',
  fuel_type   TEXT NOT NULL DEFAULT '',
  fx          REAL NOT NULL DEFAULT 0,  -- អត្រា ១ ដុល្លា = ? រៀល (0 = កំណត់ត្រាចាស់)
  pay_method  TEXT NOT NULL DEFAULT 'cash' CHECK (pay_method IN ('cash','bank')),
  note        TEXT NOT NULL DEFAULT ''
);

-- ការទទួលប្រាក់ពីអតិថិជន
CREATE TABLE IF NOT EXISTS customer_payments (
  id          TEXT PRIMARY KEY,
  pay_date    TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  amount      REAL NOT NULL CHECK (amount > 0),
  pay_method  TEXT NOT NULL DEFAULT 'cash' CHECK (pay_method IN ('cash','bank')),
  note        TEXT NOT NULL DEFAULT ''
);

-- ចំណាយ និងចំណូលផ្សេងៗ
CREATE TABLE IF NOT EXISTS expenses (
  id       TEXT PRIMARY KEY,
  exp_date TEXT NOT NULL,
  kind     TEXT NOT NULL CHECK (kind IN ('ចំណាយ','ចំណូល')),
  category TEXT NOT NULL,
  amount   REAL NOT NULL CHECK (amount > 0),
  note     TEXT NOT NULL DEFAULT '',
  pay_method TEXT NOT NULL DEFAULT 'cash' CHECK (pay_method IN ('cash','bank'))
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(exp_date);

-- ប្រវត្តិសកម្មភាព
CREATE TABLE IF NOT EXISTS activity_log (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  at       TEXT NOT NULL,
  username TEXT NOT NULL,
  action   TEXT NOT NULL
);

-- ការកំណត់ទូទៅ (ឧ. អត្រាប្តូរប្រាក់ key='fx')
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
