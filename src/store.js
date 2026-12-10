'use strict';
// ការអានទិន្នន័យ និងប្រេងលំនាំដើម
const { OWN, DEFAULT_FUELS, DEFAULT_DEPOT } = require('./config');
const { db } = require('./db');
const { T, rowOut, stmts } = require('./tables');
const { userOut, can } = require('./auth');
const { recentLogs } = require('./activity');

function getFx() { const r = db.prepare("SELECT value FROM settings WHERE key='fx'").get(); const v = r ? Number(r.value) : 0; return v > 0 ? v : 4000; }
function getDepot() {
  const get = (key, fallback) => db.prepare('SELECT value FROM settings WHERE key=?').get(key)?.value ?? fallback;
  const lang = get('lang', 'km'); // ភាសារបស់ប្រព័ន្ធ (km / en) ដូចគ្នាសម្រាប់អ្នកប្រើទាំងអស់
  return { name: get('depot_name', DEFAULT_DEPOT.name), sub: get('depot_sub', DEFAULT_DEPOT.sub), lang: lang === 'en' ? 'en' : 'km' };
}
function setLang(lang) {
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('lang', lang);
}
function setDepot({ name, sub }) {
  const put = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  put.run('depot_name', name); put.run('depot_sub', sub);
}
// ទិន្នន័យលុយ ផ្ញើតែឲ្យអ្នកដែលមានសិទ្ធិទំព័រដែលប្រើវា (ការលាក់ក្នុងទំព័រមិនគ្រប់គ្រាន់ទេ)
function hideMoney(u, s) {
  const any = (...pages) => pages.some(p => can(u, p));
  if (!any('buy', 'prices', 'rep')) {
    s.sup = [];
    s.spay = [];
    // ការគណនាស្តុកត្រូវការតែបរិមាណនៃការទិញ
    s.buy = s.buy.map(({ id, date, fuel, l, st }) => ({ id, date, fuel, l, st, inv: '', sup: '', p: 0, paid: 0, t: 0, tp: 0, fx: 0 }));
  }
  if (!any('exp', 'prices', 'rep')) s.exp = [];
  s.cin = []; // ប្រាក់ទទួលពីអតិថិជនសរុបតាមថ្ងៃ និងវិធីបង់ (មិនមានឈ្មោះអតិថិជន) សម្រាប់អ្នកបិទវេនដែលមិនឃើញទំព័រអតិថិជន
  if (!any('cus', 'rep')) {
    if (any('sales', 'meters')) s.cin = db.prepare('SELECT pay_date date, pay_method pay, SUM(amount) amt FROM customer_payments GROUP BY pay_date, pay_method').all().map((r) => ({ ...r }));
    s.cpay = [];
    s.cus = s.cus.map(c => ({ ...c, od: 0 }));
  }
}
function buildState(u) {
  const s = { fx: getFx(), depot: getDepot() };
  for (const k of Object.keys(T)) s[k] = stmts[k].all.all().map(r => rowOut(T[k], r));
  hideMoney(u, s);
  if (u.role === OWN) {
    s.users = db.prepare('SELECT * FROM users ORDER BY rowid').all().map(userOut);
    s.logs = recentLogs();
  } else { s.users = [userOut(u)]; s.logs = []; }
  return s;
}
function seedFuels() {
  if (db.prepare('SELECT COUNT(*) n FROM fuels').get().n) return;
  const st = db.prepare('INSERT INTO fuels(id,name,price,cost,capacity,opening_stock,lpt) VALUES(?,?,?,?,?,0,?)');
  for (const f of DEFAULT_FUELS) st.run(...f);
}

module.exports = { getDepot, setDepot, setLang, buildState, seedFuels };
