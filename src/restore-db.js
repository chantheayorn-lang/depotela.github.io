'use strict';
// ស្ដារពីឯកសារ Database (depot.db ដែលបានទាញយកពីទំព័របម្រុងទុក)
const fs = require('node:fs');
const path = require('node:path');
const { BACKUPS } = require('./config');
const { E, uid } = require('./util');
const { db, tx, SCHEMA_VERSION } = require('./db');
const { safetyCopy } = require('./backup');

const HEAD = 'SQLite format 3\0';
const REQUIRED = ['fuels', 'users', 'sales']; // បើគ្មានតារាងទាំងនេះ មិនមែនជា Database របស់ប្រព័ន្ធនេះ
const tables = (schema) =>
  db.prepare(`SELECT name FROM ${schema}.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`).all().map((x) => x.name);
const columns = (schema, t) => db.prepare(`PRAGMA ${schema}.table_info("${t}")`).all().map((c) => c.name);

// ចម្លងទិន្នន័យពី src ចូល main ក្នុង transaction មួយ៖ ខុសត្រង់ណាក៏មិនបាត់ទិន្នន័យបច្ចុប្បន្ន
function copyAll() {
  if (db.prepare('PRAGMA src.user_version').get().user_version > SCHEMA_VERSION) throw E(400, 'Database នេះមកពីប្រព័ន្ធកំណែថ្មីជាង');
  if (db.prepare('PRAGMA src.quick_check').get().quick_check !== 'ok') throw E(400, 'ឯកសារ Database ខូច');
  const have = new Set(tables('src'));
  if (REQUIRED.some((t) => !have.has(t))) throw E(400, 'ឯកសារនេះមិនមែនជា Database របស់ប្រព័ន្ធនេះទេ');
  safetyCopy(); // ទុកច្បាប់បច្ចុប្បន្នមុនជំនួស
  return tx(() => {
    db.exec('PRAGMA defer_foreign_keys = ON'); // ពិនិត្យទំនាក់ទំនងតារាងពេលចប់ មិនមែនពេលលុបម្តងមួយជួរ
    const mine = tables('main');
    for (const t of mine) db.exec(`DELETE FROM main."${t}"`); // រួមទាំង sessions ដូច្នេះត្រូវចូលប្រើឡើងវិញ
    const counts = {};
    for (const t of mine) {
      if (t === 'sessions' || !have.has(t)) continue;
      // យកតែជួរដែលមានទាំងពីរ ដើម្បីឲ្យ Database ចាស់ (ខ្វះជួរថ្មី) ក៏ស្ដារបាន
      const src = new Set(columns('src', t));
      const cols = columns('main', t).filter((c) => src.has(c)).map((c) => `"${c}"`).join(',');
      db.exec(`INSERT INTO main."${t}"(${cols}) SELECT ${cols} FROM src."${t}"`);
      counts[t] = db.prepare(`SELECT COUNT(*) n FROM main."${t}"`).get().n;
    }
    return { counts, relogin: true };
  });
}

function restoreDb(buf) {
  if (buf.length < 100 || buf.subarray(0, 16).toString('latin1') !== HEAD) throw E(400, 'ឯកសារនេះមិនមែនជា Database (depot.db)');
  const tmp = path.join(BACKUPS, `restore-${uid()}.db`);
  fs.writeFileSync(tmp, buf);
  try {
    db.exec(`ATTACH DATABASE '${tmp.replace(/'/g, "''")}' AS src`);
    try {
      return copyAll();
    } finally {
      db.exec('DETACH DATABASE src');
    }
  } catch (e) {
    if (e.status) throw e;
    throw E(400, 'ស្ដារមិនបាន៖ ឯកសារ Database មិនត្រឹមត្រូវ');
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

module.exports = { restoreDb };
