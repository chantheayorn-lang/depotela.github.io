'use strict';
// បើក Database ធ្វើបច្ចុប្បន្នភាព និង transaction
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, DIR, BACKUPS } = require('./config');

let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); } catch (e) {
  console.error('\nកំណែ Node.js របស់អ្នក (' + process.version + ') ចាស់ពេក។ ត្រូវការ Node.js 22.13 ឡើងទៅ។\nទាញយកកំណែ LTS ពី https://nodejs.org ហើយដំឡើង រួចដំណើរការម្តងទៀត។\n');
  process.exit(1);
}

fs.mkdirSync(BACKUPS, { recursive: true });

const db = new DatabaseSync(path.join(DIR, 'depot.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
db.exec(fs.readFileSync(path.join(ROOT, 'schema.sql'), 'utf8'));
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { try { db.exec('ROLLBACK'); } catch (_) {} throw e; }
}

// ធ្វើបច្ចុប្បន្នភាព Database ចាស់ (ដោយមិនប៉ះពាល់ទិន្នន័យដែលមាន)
// លេខកំណែរក្សាក្នុង PRAGMA user_version; migration នីមួយៗដំណើរការតែម្តង។
// ពេលប្តូររចនាសម្ព័ន្ធតារាង៖ កែ schema.sql ហើយ «បន្ថែម» មុខងារថ្មីនៅចុងបញ្ជី (កុំកែមុខងារចាស់)
const hasCol = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c);
const addCol = (t, c, type) => { if (!hasCol(t, c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`); };
const MIGRATIONS = [
  // 1: ជួរដែលបន្ថែមក្នុងកំណែមុនៗ (Database ថ្មីមានរួចហើយ)
  () => {
    const noLpt = !hasCol('fuels', 'lpt');
    addCol('fuels', 'lpt', 'REAL NOT NULL DEFAULT 1000');
    if (noLpt) for (const [n, v] of [['ម៉ាស៊ូត', 1190], ['សាំងធម្មតា', 1390], ['សាំងស៊ុបពែរ', 1390], ['ហ្គាស', 1820]]) db.prepare('UPDATE fuels SET lpt=? WHERE name=?').run(v, n);
    addCol('sales', 'invoice', "TEXT NOT NULL DEFAULT ''");
    addCol('supplier_payments', 'invoice', "TEXT NOT NULL DEFAULT ''");
    addCol('supplier_payments', 'fuel_type', "TEXT NOT NULL DEFAULT ''");
    addCol('supplier_payments', 'fx', 'REAL NOT NULL DEFAULT 0');
    addCol('purchases', 'tons', 'REAL NOT NULL DEFAULT 0');
    addCol('purchases', 'fx', 'REAL NOT NULL DEFAULT 0');
    addCol('purchases', 'ton_price', 'REAL NOT NULL DEFAULT 0');
    addCol('customers', 'kind', "TEXT NOT NULL DEFAULT ''");
    addCol('customers', 'address', "TEXT NOT NULL DEFAULT ''");
    db.prepare("UPDATE fuels SET lpt=1390 WHERE name IN ('សាំងធម្មតា','សាំងស៊ុបពែរ') AND lpt IN (1350,1330)").run();
    db.prepare("UPDATE fuels SET lpt=1820 WHERE name='ហ្គាស' AND lpt=1850").run();
  },
  // 2: ចំណាំរបស់ការបិទវេន (ពន្យល់លម្អៀង)
  () => addCol('meters', 'note', "TEXT NOT NULL DEFAULT ''"),
  // 3: ទម្រង់បិទវេនពេញលេញ៖ ABA ពិត ជំពាក់ក្នុងវេន អ្នកបិទវេន ម៉ោងបិទ (NULL = មិនបានបញ្ចូល)
  () => {
    addCol('meters', 'bank_actual', 'REAL');
    addCol('meters', 'debt_actual', 'REAL');
    addCol('meters', 'closed_time', "TEXT NOT NULL DEFAULT ''");
  },
  // 4: ការលក់លែងមានម៉ាស៊ីន (ផ្ទៀងផ្ទាត់តាមប្រេង) → លុបជួរ sales.pump
  // ក៏លុបជួរ meters.closed_by ដែលលែងប្រើ (ទទេ) ចេញដែរ
  () => {
    if (hasCol('sales', 'pump')) db.exec('ALTER TABLE sales DROP COLUMN pump');
    if (hasCol('meters', 'closed_by')) db.exec('ALTER TABLE meters DROP COLUMN closed_by');
  },
  // 5: បំណុលចាស់របស់អ្នកផ្គត់ផ្គង់ (ជា $) មុនចាប់ផ្តើមប្រើប្រព័ន្ធ
  () => addCol('suppliers', 'opening_debt', 'REAL NOT NULL DEFAULT 0 CHECK (opening_debt >= 0)'),
  // 6: វិធីបង់ប្រាក់ (សាច់ប្រាក់ / ABA) និងចំណាំ លើការទទួលប្រាក់អតិថិជន និងការបង់អ្នកផ្គត់ផ្គង់
  () => {
    for (const t of ['customer_payments', 'supplier_payments']) {
      addCol(t, 'pay_method', "TEXT NOT NULL DEFAULT 'cash' CHECK (pay_method IN ('cash','bank'))");
      addCol(t, 'note', "TEXT NOT NULL DEFAULT ''");
    }
  },
  // 7: អាសយដ្ឋានអ្នកផ្គត់ផ្គង់
  () => addCol('suppliers', 'address', "TEXT NOT NULL DEFAULT ''"),
  // 8: វិធីបង់ប្រាក់លើចំណាយ/ចំណូលផ្សេង
  () => addCol('expenses', 'pay_method', "TEXT NOT NULL DEFAULT 'cash' CHECK (pay_method IN ('cash','bank'))"),
  // 9: ស្លាកលេខរថយន្ត លើការលក់
  () => addCol('sales', 'plate', "TEXT NOT NULL DEFAULT ''"),
  // 10: ស្លាកលេខរថយន្តរបស់អតិថិជន (ច្រើនឡាន)
  () => addCol('customers', 'plates', "TEXT NOT NULL DEFAULT ''"),
  // 11: ចំណាំលើការលក់
  () => addCol('sales', 'note', "TEXT NOT NULL DEFAULT ''"),
  // 12: ប្រភេទលក់ធម្មតារបស់អតិថិជន (ដុំ / រាយ)
  () => addCol('customers', 'sale_type', "TEXT NOT NULL DEFAULT 'ដុំ' CHECK (sale_type IN ('ដុំ','រាយ'))"),
];
for (let v = db.prepare('PRAGMA user_version').get().user_version; v < MIGRATIONS.length; v++) {
  // លុបជួរមិនអាចយកមកវិញ ដូច្នេះចម្លងទុកមុន (VACUUM មិនអាចរត់ក្នុង transaction)
  if (v === 3 && hasCol('sales', 'pump')) {
    const file = path.join(BACKUPS, 'before-drop-sales-pump-' + Date.now() + '.db');
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  }
  tx(() => { MIGRATIONS[v](); db.exec(`PRAGMA user_version = ${v + 1}`); });
}

module.exports = { db, tx, SCHEMA_VERSION: MIGRATIONS.length };
