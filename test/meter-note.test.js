'use strict';
// ចំណាំរបស់ការបិទវេន ត្រូវរក្សាទុកនៅ server
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { startWithOwner } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

test('កុងទ័រ៖ រក្សាទុក និងអានចំណាំវិញ', async () => {
  const m = { id: 'm1', date: '2026-01-15', shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 10, cash: 40000, p: 4000, note: 'ចាក់ត្រឡប់ 5L' };
  const r = await s.owner('POST', '/api/sync', { ops: { meters: { up: [m] } } });
  assert.equal(r.status, 200);
  const got = (await s.owner('GET', '/api/state')).body.state.meters;
  assert.equal(got[0].note, 'ចាក់ត្រឡប់ 5L');
});

test('បិទវេន៖ រក្សាទុក ABA ពិត ជំពាក់ ម៉ោង ហើយទទេនៅជាទទេ (មិនមែន 0)', async () => {
  const base = { date: '2026-01-15', shift: 'រសៀល', pump: 1, fuel: 'f1', o: 10, e: 20, cash: 0, p: 4000 };
  const full = { ...base, id: 'm2', bank: 12000, debt: 8000, time: '17:30' };
  const blank = { ...base, id: 'm3', shift: 'យប់', o: 20, e: 30, bank: '', debt: '' };
  const r = await s.owner('POST', '/api/sync', { ops: { meters: { up: [full, blank] } } });
  assert.equal(r.status, 200);
  const got = Object.fromEntries((await s.owner('GET', '/api/state')).body.state.meters.map((m) => [m.id, m]));
  assert.deepEqual([got.m2.bank, got.m2.debt, got.m2.time], [12000, 8000, '17:30']);
  assert.deepEqual([got.m3.bank, got.m3.debt], ['', '']);
});
