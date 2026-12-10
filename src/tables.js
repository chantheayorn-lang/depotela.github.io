'use strict';
// ការផ្គូផ្គងតារាង ↔ ទំព័រ និងការពិនិត្យទិន្នន័យ
const { E, ID_RE } = require('./util');
const { db } = require('./db');

// key = ឈ្មោះក្នុងទំព័រ; c = { វាលក្នុងទំព័រ: [ជួរក្នុង DB, ប្រភេទ] }; w = ទំព័រដែលមានសិទ្ធិកែ
// lock = វាលដែលត្រូវការសិទ្ធិទំព័រ page (ព្រមទាំងការបន្ថែម និងលុបជួរ)
const T = {
  fuels: { t: 'fuels', w: ['prices', 'stock'], lock: { page: 'prices', fields: ['name', 'price', 'cost'] }, c: { name: ['name', 's'], price: ['price', 'n'], cost: ['cost', 'n'], cap: ['capacity', 'n'], open: ['opening_stock', 'n'], lpt: ['lpt', 'nd'] } },
  sup: { t: 'suppliers', w: ['buy'], c: { name: ['name', 's'], tel: ['phone', 's0'], addr: ['address', 's0'], od: ['opening_debt', 'nd'] } },
  cus: { t: 'customers', w: ['cus'], c: { name: ['name', 's'], tel: ['phone', 's0'], kind: ['kind', 's0'], addr: ['address', 's0'], plates: ['plates', 's0'], st: ['sale_type', 'stp'], od: ['opening_debt', 'n'] } },
  sales: { t: 'sales', w: ['sales'], c: { date: ['sale_date', 'd'], type: ['sale_type', 's'], fuel: ['fuel_id', 'id'], l: ['liters', 'n'], p: ['unit_price', 'n'], pay: ['pay_method', 's'], cus: ['customer_id', 'idn'], inv: ['invoice', 's0'], plate: ['plate', 's0'], note: ['note', 's0'] } },
  meters: { t: 'meters', w: ['meters', 'sales'], c: { date: ['shift_date', 'd'], shift: ['shift', 's'], pump: ['pump', 'i'], fuel: ['fuel_id', 'id'], o: ['open_reading', 'n'], e: ['close_reading', 'n'], cash: ['cash_actual', 'n'], p: ['unit_price', 'n'], note: ['note', 's0'], bank: ['bank_actual', 'nn'], debt: ['debt_actual', 'nn'], time: ['closed_time', 's0'] } },
  adj: { t: 'stock_adjustments', w: ['stock'], c: { date: ['adj_date', 'd'], fuel: ['fuel_id', 'id'], l: ['liters', 'n'], note: ['note', 's0'] } },
  buy: { t: 'purchases', w: ['buy'], c: { date: ['buy_date', 'd'], inv: ['invoice', 's0'], sup: ['supplier_id', 'id'], fuel: ['fuel_id', 'id'], l: ['liters', 'n'], p: ['unit_cost', 'n'], paid: ['paid', 'n'], t: ['tons', 'nd'], tp: ['ton_price', 'nd'], fx: ['fx', 'nd'], st: ['status', 's'] } },
  spay: { t: 'supplier_payments', w: ['buy'], c: { date: ['pay_date', 'd'], sup: ['supplier_id', 'id'], amt: ['amount', 'n'], inv: ['invoice', 's0'], ft: ['fuel_type', 's0'], fx: ['fx', 'nd'], pay: ['pay_method', 'pm'], note: ['note', 's0'] } },
  cpay: { t: 'customer_payments', w: ['cus'], c: { date: ['pay_date', 'd'], cus: ['customer_id', 'id'], amt: ['amount', 'n'], pay: ['pay_method', 'pm'], note: ['note', 's0'] } },
  exp: { t: 'expenses', w: ['exp'], c: { date: ['exp_date', 'd'], type: ['kind', 's'], cat: ['category', 's'], amt: ['amount', 'n'], note: ['note', 's0'], pay: ['pay_method', 'pm'] } },
};
const ORDER = ['fuels', 'sup', 'cus', 'sales', 'meters', 'adj', 'buy', 'spay', 'cpay', 'exp']; // លំដាប់ដាក់ចូល (FK)

function conv(type, v, key) {
  const bad = () => E(400, 'ទិន្នន័យមិនត្រឹមត្រូវ៖ ' + key);
  switch (type) {
    case 's': { const s = String(v ?? '').trim(); if (!s || s.length > 200) throw bad(); return s; }
    case 's0': { const s = String(v ?? '').trim(); if (s.length > 200) throw bad(); return s; }
    case 'n': { const n = typeof v === 'number' ? v : (String(v ?? '').trim() === '' ? NaN : Number(v)); if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw bad(); return n; }
    case 'nn': { if (v === undefined || v === null || String(v).trim() === '') return null; return conv('n', v, key); } // លេខ ឬទទេ (NULL)
    case 'nd': { if (v === undefined || v === null || v === '') return 0; return conv('n', v, key); }
    case 'pm': { if (v === undefined || v === null || v === '') return 'cash'; if (v !== 'cash' && v !== 'bank') throw bad(); return v; } // វិធីបង់ប្រាក់៖ ទទេ = សាច់ប្រាក់ (ទិន្នន័យចាស់)
    case 'stp': { if (v === undefined || v === null || v === '') return 'ដុំ'; if (v !== 'ដុំ' && v !== 'រាយ') throw bad(); return v; } // ប្រភេទលក់របស់អតិថិជន៖ ទទេ = ដុំ (ទិន្នន័យចាស់)
    case 'i': { const n = Math.round(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 1000) throw bad(); return n; }
    case 'd': { const s = String(v ?? ''); const d = new Date(s + 'T00:00:00Z'); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(d) || d.toISOString().slice(0, 10) !== s) throw bad(); return s; }
    case 'id': { const s = String(v ?? ''); if (!ID_RE.test(s)) throw bad(); return s; }
    case 'idn': { if (v === '' || v == null) return null; const s = String(v); if (!ID_RE.test(s)) throw bad(); return s; }
  }
  throw bad();
}
function rowIn(spec, o) {
  if (!o || typeof o !== 'object') throw E(400, 'ទិន្នន័យមិនត្រឹមត្រូវ');
  const id = conv('id', o.id, 'id');
  return [id, ...Object.entries(spec.c).map(([k, [, ty]]) => conv(ty, o[k], k))];
}
function rowOut(spec, r) {
  const o = { id: r.id };
  for (const [k, [col, ty]] of Object.entries(spec.c)) o[k] = ((ty === 'idn' || ty === 'nn') && r[col] == null) ? '' : r[col];
  return o;
}
const stmts = {};
for (const [k, s] of Object.entries(T)) {
  const cols = Object.values(s.c).map(x => x[0]);
  stmts[k] = {
    up: db.prepare(`INSERT INTO ${s.t}(id,${cols.join(',')}) VALUES(?${',?'.repeat(cols.length)}) ON CONFLICT(id) DO UPDATE SET ${cols.map(c => `${c}=excluded.${c}`).join(',')}`),
    del: db.prepare(`DELETE FROM ${s.t} WHERE id=?`),
    all: db.prepare(`SELECT * FROM ${s.t} ORDER BY rowid`),
    get: db.prepare(`SELECT * FROM ${s.t} WHERE id=?`),
  };
}

// ជួរថ្មី (values ពី rowIn) ប៉ះវាលដែលចាក់សោឬទេ
function touchesLocked(key, values) {
  const { c, lock } = T[key];
  const old = stmts[key].get.get(values[0]);
  return !old || Object.entries(c).some(([field, [col]], i) => lock.fields.includes(field) && old[col] !== values[i + 1]);
}

module.exports = { T, ORDER, conv, rowIn, rowOut, stmts, touchesLocked };
