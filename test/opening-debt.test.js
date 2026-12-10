'use strict';
// បំណុលចាស់ (មុនប្រើប្រព័ន្ធ) របស់អតិថិជន និងអ្នកផ្គត់ផ្គង់
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');
const { startServer, startWithOwner } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

const sync = (ops) => s.owner('POST', '/api/sync', { ops });
const state = async () => (await s.owner('GET', '/api/state')).body.state;

test('បំណុលចាស់អតិថិជន និងអ្នកផ្គត់ផ្គង់ រក្សាទុក ហើយអានវិញបាន', async () => {
  const r = await sync({
    cus: { up: [{ id: 'cus00001', name: 'C', tel: '', kind: '', addr: '', od: 25000 }] },
    sup: { up: [{ id: 'sup00001', name: 'S', tel: '', od: 1200.5 }] },
  });
  assert.equal(r.status, 200);
  const st = await state();
  assert.equal(st.cus.find((c) => c.id == 'cus00001').od, 25000);
  assert.equal(st.sup.find((x) => x.id == 'sup00001').od, 1200.5);
});

test('អ្នកផ្គត់ផ្គង់ដែលមិនផ្ញើ od ទទួលបាន 0 ហើយ od អវិជ្ជមានត្រូវបដិសេធ', async () => {
  assert.equal((await sync({ sup: { up: [{ id: 'sup00002', name: 'T', tel: '' }] } })).status, 200);
  assert.equal((await state()).sup.find((x) => x.id == 'sup00002').od, 0);
  assert.equal((await sync({ sup: { up: [{ id: 'sup00003', name: 'U', tel: '', od: -5 }] } })).status, 400);
});

test('បំណុលអ្នកផ្គត់ផ្គង់ = បំណុលចាស់ + ការទិញ − ការបង់', () => {
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const debt = vm.runInContext(`
    S.sup = [{ id: 's1', od: 100 }, { id: 's2' }];
    S.buy = [{ sup: 's1', st: 'ទទួលរួច', l: 1000, p: 4000, paid: 0, fx: 4000 }];
    S.spay = [{ sup: 's1', amt: 2000000, fx: 4000 }];
    [sdebt(S.sup[0]), sdebt(S.sup[1])].join()`, ctx);
  assert.equal(debt, '600,0'); // 100 + 1000 − 500
});

test('Database ចាស់ (មិនមាន opening_debt) ទទួលបានជួរថ្មី ហើយទិន្នន័យនៅដដែល', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-od-'));
  try {
    const db = new DatabaseSync(path.join(dir, 'depot.db'));
    db.exec(`CREATE TABLE suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '');
      INSERT INTO suppliers VALUES ('s1', 'Old', '012');`);
    db.close();
    await (await startServer({ DATA_DIR: dir })).stop();
    const d2 = new DatabaseSync(path.join(dir, 'depot.db'));
    const rows = d2.prepare('SELECT id, name, opening_debt FROM suppliers').all().map((r) => ({ ...r }));
    d2.close();
    assert.deepStrictEqual(rows, [{ id: 's1', name: 'Old', opening_debt: 0 }]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('ការទទួលប្រាក់ និងការបង់អ្នកផ្គត់ផ្គង់ មានវិធីបង់ប្រាក់ និងចំណាំ', async () => {
  await sync({ cus: { up: [{ id: 'cus00002', name: 'C2', tel: '', kind: '', addr: '', od: 0 }] }, sup: { up: [{ id: 'sup00009', name: 'S9', tel: '', od: 0 }] } });
  const r = await sync({
    cpay: { up: [{ id: 'cp000001', date: '2026-01-15', cus: 'cus00002', amt: 5000, pay: 'bank', note: 'ABA #1' }, { id: 'cp000002', date: '2026-01-15', cus: 'cus00002', amt: 100 }] },
    spay: { up: [{ id: 'sp000001', date: '2026-01-15', sup: 'sup00009', amt: 10, inv: '', ft: '', fx: 4000, pay: 'bank', note: 'ផ្ទេរ' }] },
  });
  assert.equal(r.status, 200);
  const st = await state();
  const cp = Object.fromEntries(st.cpay.map((p) => [p.id, p]));
  assert.deepStrictEqual([cp.cp000001.pay, cp.cp000001.note, cp.cp000002.pay, cp.cp000002.note], ['bank', 'ABA #1', 'cash', '']); // មិនផ្ញើ = សាច់ប្រាក់
  assert.deepStrictEqual([st.spay[0].pay, st.spay[0].note], ['bank', 'ផ្ទេរ']);
  assert.equal((await sync({ cpay: { up: [{ id: 'cp000003', date: '2026-01-15', cus: 'cus00002', amt: 1, pay: 'debt' }] } })).status, 400);
});

test('Database ចាស់ទទួលបាន pay_method/note លើតារាងបង់ប្រាក់', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-pm-'));
  try {
    const db = new DatabaseSync(path.join(dir, 'depot.db'));
    db.exec(`CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', opening_debt REAL NOT NULL DEFAULT 0);
      CREATE TABLE customer_payments (id TEXT PRIMARY KEY, pay_date TEXT NOT NULL, customer_id TEXT NOT NULL REFERENCES customers(id), amount REAL NOT NULL CHECK (amount > 0));
      INSERT INTO customers(id, name) VALUES ('c1', 'X'); INSERT INTO customer_payments VALUES ('p1', '2026-01-01', 'c1', 900);`);
    db.close();
    await (await startServer({ DATA_DIR: dir })).stop();
    const d2 = new DatabaseSync(path.join(dir, 'depot.db'));
    const rows = d2.prepare('SELECT id, amount, pay_method, note FROM customer_payments').all().map((r) => ({ ...r }));
    d2.close();
    assert.deepStrictEqual(rows, [{ id: 'p1', amount: 900, pay_method: 'cash', note: '' }]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('អ្នកផ្គត់ផ្គង់មានអាសយដ្ឋាន ហើយថ្ងៃអនាគតត្រូវបដិសេធ (បញ្ជាទិញមិនទាន់ទទួល អាចបាន)', async () => {
  assert.equal((await sync({ sup: { up: [{ id: 'sup00010', name: 'A', tel: '', addr: 'ភ្នំពេញ', od: 0 }] } })).status, 200);
  assert.equal((await state()).sup.find((x) => x.id == 'sup00010').addr, 'ភ្នំពេញ');
  const far = '2999-01-01';
  const row = { id: 'ex000010', date: far, type: 'ចំណាយ', cat: 'ផ្សេងៗ', amt: 100, note: '' };
  const r = await sync({ exp: { up: [row] } });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /អនាគត/);
  const buy = (st) => ({ id: 'bf000010', date: far, inv: '', sup: 'sup00010', fuel: 'f1', l: 10, p: 3000, paid: 0, t: 0, tp: 0, fx: 4000, st });
  assert.equal((await sync({ buy: { up: [buy('បញ្ជាទិញ')] } })).status, 200);
  assert.equal((await sync({ buy: { up: [buy('ទទួលរួច')] } })).status, 400);
});

test('ចំណាយមានវិធីបង់ប្រាក់ (មិនផ្ញើ = សាច់ប្រាក់)', async () => {
  const base = { date: '2026-01-15', type: 'ចំណាយ', cat: 'ផ្សេងៗ', amt: 100, note: '' };
  assert.equal((await sync({ exp: { up: [{ id: 'ex000001', ...base, pay: 'bank' }, { id: 'ex000002', ...base }] } })).status, 200);
  const st = await state();
  assert.deepStrictEqual([st.exp.find((e) => e.id == 'ex000001').pay, st.exp.find((e) => e.id == 'ex000002').pay], ['bank', 'cash']);
  assert.equal((await sync({ exp: { up: [{ id: 'ex000003', ...base, pay: 'debt' }] } })).status, 400);
});

test('បន្ថែមប្រេងថ្មី៖ ស្ទួនឈ្មោះបដិសេធ លុបបានតែពេលគ្មានកំណត់ត្រាប្រើ', async () => {
  const fuel = (id, name) => ({ id, name, price: 5000, cost: 4500, cap: 8000, open: 0, lpt: 1200 });
  assert.equal((await sync({ fuels: { up: [fuel('fnew0001', 'សាំង EX')] } })).status, 200);
  assert.ok((await state()).fuels.some((f) => f.name == 'សាំង EX'));
  assert.equal((await sync({ fuels: { up: [fuel('fnew0002', 'សាំង EX')] } })).status, 409); // ឈ្មោះស្ទួន
  // ប្រេងមានការលក់ → លុបមិនបាន
  assert.equal((await sync({ adj: { up: [{ id: 'adjf0001', date: '2026-01-15', fuel: 'fnew0001', l: 50, note: '' }] } })).status, 200);
  assert.equal((await sync({ fuels: { del: ['fnew0001'] } })).status, 409);
  assert.equal((await sync({ adj: { del: ['adjf0001'] } })).status, 200);
  assert.equal((await sync({ fuels: { del: ['fnew0001'] } })).status, 200);
  assert.ok(!(await state()).fuels.some((f) => f.id == 'fnew0001'));
});

test('ការលក់មានស្លាកលេខរថយន្ត (មិនផ្ញើ = ទទេ)', async () => {
  await sync({ cus: { up: [{ id: 'cus00007', name: 'C7', tel: '', kind: '', addr: '', od: 0 }] }, adj: { up: [{ id: 'adjs0001', date: '2026-01-15', fuel: 'f1', l: 500, note: '' }] } });
  const sale = { date: '2026-01-15', type: 'ដុំ', fuel: 'f1', l: 10, p: 4200, pay: 'debt', cus: 'cus00007', inv: '' };
  const r = await sync({ sales: { up: [{ id: 'sl000001', ...sale, plate: '2AB-1234' }, { id: 'sl000002', ...sale }] } });
  assert.equal(r.status, 200);
  const st = await state();
  const g = (id) => st.sales.find((x) => x.id == id);
  assert.deepStrictEqual([g('sl000001').plate, g('sl000002').plate], ['2AB-1234', '']);
});

test('អតិថិជនមានស្លាកលេខរថយន្តច្រើនឡាន ហើយ platesOf បំបែកបានត្រឹមត្រូវ', async () => {
  assert.equal((await sync({ cus: { up: [{ id: 'cus00008', name: 'C8', tel: '', kind: '', addr: '', plates: '2AB-1234, 3CD-5678;\n1EF-0001', od: 0 }] } })).status, 200);
  const st = await state();
  assert.equal(st.cus.find((c) => c.id == 'cus00008').plates, '2AB-1234, 3CD-5678;\n1EF-0001');
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const list = vm.runInContext(`S.cus = [{ id: 'a', plates: '2AB-1234, 3CD-5678;\\n1EF-0001' }, { id: 'b' }];
    JSON.stringify([platesOf('a'), platesOf('b'), platesOf('x')])`, ctx);
  assert.deepStrictEqual(JSON.parse(list), [['2AB-1234', '3CD-5678', '1EF-0001'], [], []]);
});

test('ចំណាត់ថ្នាក់ចំណាយ វាយឈ្មោះថ្មីបាន ហើយបញ្ជីបន្ថែមប្រភេទដែលធ្លាប់ប្រើ', async () => {
  const row = { date: '2026-01-15', type: 'ចំណាយ', amt: 100, note: '', pay: 'cash' };
  assert.equal((await sync({ exp: { up: [{ id: 'ex000020', ...row, cat: 'ថ្លៃប្រេងម៉ាស៊ីនភ្លើង' }] } })).status, 200);
  assert.equal((await sync({ exp: { up: [{ id: 'ex000021', ...row, cat: '' }] } })).status, 400); // ទទេមិនបាន
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const cats = vm.runInContext(`S.exp = [{ cat: 'ថ្លៃប្រេងម៉ាស៊ីនភ្លើង' }, { cat: 'ប្រាក់ខែ' }];
    JSON.stringify(M.exp.f.find((f) => f.k == 'cat').o().map((x) => x[0]))`, ctx);
  assert.deepStrictEqual(JSON.parse(cats), ['ប្រាក់ខែ', 'ថ្លៃអគ្គិសនី', 'ថ្លៃទឹក', 'ថ្លៃថែទាំ', 'ថ្លៃជួល', 'បង់ពន្ធ', 'ផ្សេងៗ', 'ថ្លៃប្រេងម៉ាស៊ីនភ្លើង']);
});

test('ព្រមានមុនលុបការលក់ជំពាក់ ដែលធ្វើឲ្យអតិថិជនមានឥណទាន', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const w = vm.runInContext(`
    S.cus = [{ id: 'c1', name: 'សុខា', od: 0 }, { id: 'c2', name: 'ចាន់', od: 0 }];
    S.sales = [{ id: 's1', cus: 'c1', pay: 'debt', l: 10, p: 5000 }, { id: 's2', cus: 'c2', pay: 'debt', l: 10, p: 5000 }, { id: 's3', cus: 'c1', pay: 'cash', l: 1, p: 100 }];
    S.cpay = [{ id: 'p1', cus: 'c1', amt: 30000 }];
    JSON.stringify([delWarn('sales', 's1'), delWarn('sales', 's2'), delWarn('sales', 's3'), delWarn('exp', 's1')])`, ctx);
  const [a, b, c, d] = JSON.parse(w);
  assert.match(a, /មិនទាន់ទូទាត់រួច <b class=neg>20,000៛<\/b>/); // ជំពាក់ 50,000 សង 30,000 → នៅសល់ 20,000 ជាក្រហម ដិត
  assert.ok(!a.includes('បង់លើស')); // មិនមានប្រយោគបង់លើសទៀតទេ
  assert.match(b, /មិនទាន់ទូទាត់រួច <b class=neg>50,000៛<\/b>/); // ការលក់ជំពាក់ថ្មី មិនទាន់មានការទូទាត់ ក៏ព្រមានដែរ
  assert.deepStrictEqual([c, d], ['', '']); // មិនមែនការលក់ជំពាក់ / តារាងផ្សេង
});

test('បុគ្គលិកលក់ លុបការលក់ជំពាក់៖ បង្ហាញចំនួនការលក់នោះ (មិនឃើញការទូទាត់)', () => {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const w = vm.runInContext(`
    ME = { role: 'បុគ្គលិកលក់' };
    S.cus = [{ id: 'c1', name: 'សុខា', od: 0 }];
    S.sales = [{ id: 's1', cus: 'c1', pay: 'debt', l: 10, p: 5000 }];
    delWarn('sales', 's1')`, ctx);
  assert.match(w, /<b class=neg>50,000៛<\/b>/);
});

test('ការលក់មានចំណាំ (មិនផ្ញើ = ទទេ)', async () => {
  const sale = { date: '2026-01-15', type: 'ដុំ', fuel: 'f1', l: 5, p: 4200, pay: 'cash', cus: null, inv: '' };
  assert.equal((await sync({ sales: { up: [{ id: 'sln00001', ...sale, note: 'ទទួលដោយអ្នកបើកឡាន' }, { id: 'sln00002', ...sale }] } })).status, 200);
  const st = await state();
  const g = (id) => st.sales.find((x) => x.id == id);
  assert.deepStrictEqual([g('sln00001').note, g('sln00002').note], ['ទទួលដោយអ្នកបើកឡាន', '']);
});

test('អតិថិជនមានប្រភេទលក់ ដុំ/រាយ (មិនផ្ញើ = ដុំ) ហើយបដិសេធតម្លៃផ្សេង', async () => {
  const c = { name: 'X', tel: '', kind: '', addr: '', od: 0 };
  assert.equal((await sync({ cus: { up: [{ id: 'cuss0001', ...c, st: 'រាយ' }, { id: 'cuss0002', ...c, name: 'Y' }] } })).status, 200);
  const st = await state();
  const g = (id) => st.cus.find((x) => x.id == id);
  assert.deepStrictEqual([g('cuss0001').st, g('cuss0002').st], ['រាយ', 'ដុំ']);
  assert.equal((await sync({ cus: { up: [{ id: 'cuss0003', ...c, name: 'Z', st: 'ផ្សេង' }] } })).status, 400);
});

test('ស្វែងរកកែសម្រួលស្តុក៖ តាមខែ ប្រេង និងមូលហេតុ (មិនប្រកាន់អក្សរធំ/តូច)', () => {
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const n = (aj) => vm.runInContext(`AJ = ${JSON.stringify(aj)};
    [{ date: '2026-12-01', fuel: 'f1', note: 'Refill' }, { date: '2026-12-02', fuel: 'f1', note: 'evaporation' },
     { date: '2026-11-20', fuel: 'f2', note: 'refill 2' }, { date: '2026-12-03', fuel: 'f2' }].filter(M.adj.flt).length`, ctx);
  assert.equal(n({ m: '', f: '', q: '' }), 4); // មិនបំពេញ = បង្ហាញទាំងអស់
  assert.equal(n({ m: '2026-12', f: '', q: '' }), 3);
  assert.equal(n({ m: '', f: 'f2', q: '' }), 2);
  assert.equal(n({ m: '', f: '', q: 'REFILL' }), 2);
  assert.equal(n({ m: '2026-12', f: 'f1', q: 'refill' }), 1);
  assert.equal(n({ m: '', f: '', q: 'zzz' }), 0); // note ទទេក៏មិនបំបែកការស្វែងរក
});
