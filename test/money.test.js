'use strict';
// កូដទំព័រ៖ អត្រាប្តូរប្រាក់ ការកែកំណត់ត្រាចាស់ និងថ្លៃដើម (FIFO)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page() {
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js', 'views.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  }
  vm.runInContext(`S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត', price: 4200, cost: 3000, open: 0, cap: 1, lpt: 1000 }]`, ctx);
  return (code) => JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, ctx));
}
const buy = (id, date, l, p, extra = '') => `{ id: '${id}', date: '${date}', fuel: 'f1', sup: 'x', st: 'ទទួលរួច', l: ${l}, p: ${p}, paid: 0, fx: 4000 ${extra} }`;
const sale = (id, date, l) => `{ id: '${id}', date: '${date}', fuel: 'f1', l: ${l}, p: 4200, pay: 'cash' }`;

test('ប្តូរអត្រា៖ បំណុល និងប្រវត្តិបង់ប្រាក់ជា $ មិនប្រែ', () => {
  const run = page();
  const out = run(`
    S.buy = [${buy('b1', '2026-01-01', 1000, 4000)}];          // $1000
    S.spay = [{ id: 'p1', sup: 'x', amt: 1600000, fx: 4000 }]; // $400
    const at = (fx) => { S.fx = fx; return [sdebt({ id: 'x' }), M.spay.c[4][1](S.spay[0]), M.spay.e(S.spay[0]).amt]; };
    return [at(4000), at(4100)];`);
  assert.deepStrictEqual(out, [[600, '$400', 400], [600, '$400', 400]]);
});

test('កែកំណត់ត្រាចាស់ រក្សាអត្រា តម្លៃលក់ និងប្រាក់បង់ខ្លះ', () => {
  const run = page();
  const out = run(`
    S.fx = 4100;
    const b = { fuel: 'f1', sup: 'x', qty: 1000, price: 1000, paid: 'ពេលក្រោយ' };
    M.buy.v(b, { fx: 4000, paid: 500000, l: 1000, p: 4000 });
    const pay = { sup: 'x' }; M.spay.v(pay, { fx: 4000 });
    const shift = { fuel: 'f1', o: 0, e: 10 }; M.meters.v(shift, { fuel: 'f1', p: 3900 });
    const fresh = { fuel: 'f1', o: 0, e: 10 }; M.meters.v(fresh);
    return [b.fx, b.p, b.paid, pay.fx, shift.p, fresh.p];`);
  assert.deepStrictEqual(out, [4000, 4000, 500000, 4000, 3900, 4200]);
});

test('ថ្លៃដើមតាមអត្រាពេលសង; ផ្នែកនៅជំពាក់តាមអត្រាបច្ចុប្បន្ន', () => {
  const run = page();
  const out = run(`
    S.buy = [${buy('b1', '2026-01-01', 100, 4000)}, ${buy('b2', '2026-01-02', 100, 4000)}]; // ការទិញមួយ $100
    S.spay = [
      { id: 'p1', date: '2026-01-05', sup: 'x', ft: 'ប្រេងរាវ', amt: 600000, fx: 4000 },  // $150
      { id: 'p2', date: '2026-01-06', sup: 'x', ft: 'ហ្គាស', amt: 400000, fx: 4000 },     // ប្រភេទផ្សេង មិនកាត់
      { id: 'p3', date: '2026-01-07', sup: 'y', ft: 'ប្រេងរាវ', amt: 400000, fx: 4000 },  // អ្នកផ្គត់ផ្គង់ផ្សេង
    ];
    S.fx = 4200;
    const c = buyCost();
    return [c.get('b1'), c.get('b2')];`);
  // b1 សងអស់ @4000; b2 សង $50 @4000 + នៅជំពាក់ $50 @4200
  assert.deepStrictEqual(out, [4000, 4100]);
});

test('ការទិញថ្មី និងអត្រាថ្មី មិនប្តូរចំណេញខែចាស់ដែលសងអស់ហើយ', () => {
  const run = page();
  const out = run(`
    S.buy = [${buy('b1', '2026-01-01', 100, 3500, ', paid: 350000')}];
    S.sales = [${sale('s1', '2026-01-10', 60)}];
    const before = pl('2026-01').cogs;
    S.buy.push(${buy('b2', '2026-02-01', 100, 3900)});
    S.sales.push(${sale('s2', '2026-02-10', 60)});
    S.fx = 4100;
    return [before, pl('2026-01').cogs, pl('2026-02').cogs, cst(S.fuels[0])];`);
  // b2 មិនទាន់សង៖ $0.975/L × 4100 = 3997.5
  // ខែ ២ ៖ ៤០L ចាស់ @3500 + ២០L ថ្មី @3997.5; ស្តុកសល់ ៨០L @3997.5
  assert.deepStrictEqual(out, [210000, 210000, 219950, 3997.5]);
});

test('ស្តុកដើម និងការកែស្តុក ចូលក្នុងលំដាប់ FIFO', () => {
  const run = page();
  const out = run(`
    S.fuels[0].open = 50;
    S.buy = [${buy('b1', '2026-01-02', 100, 3500)}];
    S.adj = [{ id: 'a1', date: '2026-01-03', fuel: 'f1', l: -50 }];
    S.sales = [${sale('s1', '2026-01-04', 10)}, ${sale('s2', '2026-01-05', 100)}];
    const c = fifo(S.fuels[0]).cogs;
    return [c.get('s1'), c.get('s2')];`);
  // ការខ្វះ ៥០L យកពីស្តុកដើម; s2 លក់លើសស្តុកដែលមាន ១០L គិតតាមតម្លៃទិញចុងក្រោយ
  assert.deepStrictEqual(out, [35000, 350000]);
});
