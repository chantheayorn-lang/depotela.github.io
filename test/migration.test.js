'use strict';
// ការធ្វើបច្ចុប្បន្នភាព Database ចាស់ និងលេខកំណែ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { startServer } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-migrate-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

function query(sql) {
  const db = new DatabaseSync(path.join(dir, 'depot.db'));
  try { return db.prepare(sql).all().map((r) => ({ ...r })); } finally { db.close(); }
}
const boot = async () => (await startServer({ DATA_DIR: dir })).stop();

test('Database ចាស់ទទួលបានជួរថ្មី ហើយទិន្នន័យនៅដដែល', async () => {
  const db = new DatabaseSync(path.join(dir, 'depot.db'));
  db.exec(`CREATE TABLE fuels (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, price REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0, capacity REAL NOT NULL DEFAULT 0, opening_stock REAL NOT NULL DEFAULT 0);
    INSERT INTO fuels VALUES ('f1', 'ម៉ាស៊ូត', 4000, 3800, 100, 5);`);
  db.close();
  await boot();
  assert.deepStrictEqual(query('SELECT price, opening_stock, lpt FROM fuels'), [{ price: 4000, opening_stock: 5, lpt: 1190 }]);
  assert.deepStrictEqual(query('PRAGMA user_version'), [{ user_version: 12 }]);
});

test('migration ដែលបានធ្វើហើយ មិនដំណើរការម្តងទៀត', async () => {
  const db = new DatabaseSync(path.join(dir, 'depot.db'));
  db.exec("UPDATE fuels SET name = 'ហ្គាស', lpt = 1850");
  db.close();
  await boot();
  assert.deepStrictEqual(query('SELECT lpt FROM fuels'), [{ lpt: 1850 }]);
});

test('លុបជួរ sales.pump៖ ទិន្នន័យការលក់នៅដដែល ហើយមានច្បាប់ចម្លងមុនលុប', async () => {
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-droppump-'));
  try {
    await (await startServer({ DATA_DIR: d2 })).stop(); // បង្កើត Database ថ្មីដែលទាន់សម័យ
    const db = new DatabaseSync(path.join(d2, 'depot.db'));
    db.exec(`ALTER TABLE sales ADD COLUMN pump INTEGER NOT NULL DEFAULT 1;
      INSERT INTO sales(id, sale_date, sale_type, fuel_id, liters, unit_price, pay_method, pump)
        SELECT 's1', '2026-01-15', 'រាយ', id, 12, 4000, 'cash', 3 FROM fuels LIMIT 1;
      PRAGMA user_version = 3;`); // ធ្វើត្រាប់ជា Database មុន migration ទី ៤
    db.close();
    await (await startServer({ DATA_DIR: d2 })).stop();
    const after = new DatabaseSync(path.join(d2, 'depot.db'));
    const cols = after.prepare('PRAGMA table_info(sales)').all().map((c) => c.name);
    const sale = after.prepare('SELECT id, liters FROM sales').all().map((r) => ({ ...r }));
    after.close();
    assert.ok(!cols.includes('pump'));
    assert.deepStrictEqual(sale, [{ id: 's1', liters: 12 }]);
    assert.ok(fs.readdirSync(path.join(d2, 'backups')).some((f) => f.startsWith('before-drop-sales-pump-')));
  } finally {
    try { fs.rmSync(d2, { recursive: true, force: true }); } catch (_) {} // Windows ប្រហែលនៅចាក់សោឯកសារ ទុកឲ្យប្រព័ន្ធសម្អាតពេលក្រោយ
  }
});

// migration ៧ ដល់ ១២៖ ជួរថ្មីមានតម្លៃលំនាំដើមលើទិន្នន័យចាស់ (CODING.md៖ ប្តូរ Database ត្រូវមានតេស្តទីនេះ)
test('Database ចាស់ទទួលជួរថ្មីរបស់ migration ៧ ដល់ ១២ ជាមួយតម្លៃលំនាំដើម', async () => {
  const d3 = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-m7-'));
  try {
    const db = new DatabaseSync(path.join(d3, 'depot.db'));
    db.exec(`CREATE TABLE suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '');
      CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', opening_debt REAL NOT NULL DEFAULT 0);
      CREATE TABLE expenses (id TEXT PRIMARY KEY, exp_date TEXT NOT NULL, kind TEXT NOT NULL, category TEXT NOT NULL, amount REAL NOT NULL, note TEXT NOT NULL DEFAULT '');
      INSERT INTO suppliers VALUES ('s1', 'Old', '012');
      INSERT INTO customers VALUES ('c1', 'Old', '012', 0);
      INSERT INTO expenses VALUES ('e1', '2026-01-15', 'ចំណាយ', 'ប្រាក់ខែ', 100, '');`);
    db.close();
    await (await startServer({ DATA_DIR: d3 })).stop();
    const after = new DatabaseSync(path.join(d3, 'depot.db'));
    const one = (sql) => ({ ...after.prepare(sql).get() });
    const cols = (t) => after.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
    const got = {
      sup: one('SELECT address FROM suppliers'),
      cus: one('SELECT plates, sale_type FROM customers'),
      exp: one('SELECT pay_method FROM expenses'),
      sales: ['plate', 'note'].filter((c) => cols('sales').includes(c)),
      ver: one('PRAGMA user_version').user_version,
    };
    after.close();
    assert.deepStrictEqual(got, { sup: { address: '' }, cus: { plates: '', sale_type: 'ដុំ' }, exp: { pay_method: 'cash' }, sales: ['plate', 'note'], ver: 12 });
  } finally {
    try { fs.rmSync(d3, { recursive: true, force: true }); } catch (_) {} // Windows ប្រហែលនៅចាក់សោឯកសារ ទុកឲ្យប្រព័ន្ធសម្អាត
  }
});
