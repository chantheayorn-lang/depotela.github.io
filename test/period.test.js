'use strict';
// ស្វែងរកការទិញតាមខែ និងឆ្នាំ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({});
for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);

test('តម្រងការទិញ៖ ឆ្នាំ ខែ ឬទាំងពីរ', () => {
  const found = (y, m) => vm.runInContext(`
    BF = { q: '', y: '${y}', m: '${m}' };
    ['2026-03-05', '2026-04-10', '2025-03-20'].map((date) => ({ date })).filter(M.buy.flt).map((r) => r.date).join()`, ctx);
  assert.strictEqual(found('', ''), '2026-03-05,2026-04-10,2025-03-20');
  assert.strictEqual(found('2026', ''), '2026-03-05,2026-04-10');
  assert.strictEqual(found('', '03'), '2026-03-05,2025-03-20');
  assert.strictEqual(found('2026', '03'), '2026-03-05');
});

test('តម្រងការទិញ៖ តាមប្រភេទប្រេង រួមជាមួយខែ', () => {
  const found = (m, f) => vm.runInContext(`
    BF = { q: '', y: '', m: '${m}', f: '${f}' };
    [{ date: '2026-03-05', fuel: 'a' }, { date: '2026-03-06', fuel: 'b' }, { date: '2026-04-01', fuel: 'a' }].filter(M.buy.flt).map((r) => r.date).join()`, ctx);
  assert.strictEqual(found('', 'a'), '2026-03-05,2026-04-01');
  assert.strictEqual(found('03', 'b'), '2026-03-06');
  assert.strictEqual(found('04', 'b'), '');
});

test('ជំពាក់នៅសល់៖ សងបំណុលចាស់មុន ហើយការលក់ដែលសងគ្រប់បង្ហាញ ០', () => {
  const left = vm.runInContext(`
    S.cus = [{ id: 'c1', od: 0 }, { id: 'c2', od: 2000 }];
    const sale = (id, cus, date, amt) => ({ id, cus, date, pay: 'debt', l: 1, p: amt });
    S.sales = [sale('b', 'c1', '2026-01-02', 5000), sale('a', 'c1', '2026-01-01', 10000), sale('c', 'c1', '2026-01-03', 3000), sale('d', 'c2', '2026-01-01', 1000), { id: 'x', cus: 'c1', date: '2026-01-01', pay: 'cash', l: 1, p: 9 }];
    S.cpay = [{ id: 'p1', cus: 'c1', amt: 9000 }, { id: 'p2', cus: 'c2', amt: 2500 }];
    JSON.stringify(Object.fromEntries(debtLeft()))`, ctx);
  // c1: សង 9,000 កាត់ការលក់ a (10,000 ចាស់បំផុត) នៅសល់ 1,000។ c2: បំណុលចាស់ 2,000 + សង 2,500 → d នៅសល់ 500
  assert.deepEqual(JSON.parse(left), { a: 1000, b: 5000, c: 3000, d: 500 });
});
