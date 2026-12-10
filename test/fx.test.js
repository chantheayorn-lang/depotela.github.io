'use strict';
// កូដទំព័រ (core.js)៖ ការផ្ទុកទិន្នន័យមិនត្រូវកែកំណត់ត្រាដែលមានអត្រាប្តូរប្រាក់រួចហើយ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page() {
  const ctx = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  // ផ្ទុកទិន្នន័យដូចពេលបើកទំព័រ ហើយយកលទ្ធផលមកពិនិត្យ
  return (buy, spay) =>
    JSON.parse(vm.runInContext(`S = DEF(); S.buy = ${JSON.stringify(buy)}; S.spay = ${JSON.stringify(spay)}; fxMig(); JSON.stringify({ buy: S.buy, spay: S.spay })`, ctx));
}

test('ការទិញ និងការបង់ប្រាក់នៅអត្រា 4100 រក្សាដដែល', () => {
  const buy = [{ id: 'b1', l: 1000, p: 3444, tp: 4100000, fx: 4100, paid: 3444000 }];
  const spay = [{ id: 'p1', amt: 4100000, fx: 4100 }];
  assert.deepStrictEqual(page()(buy, spay), { buy, spay });
});

test('ការបង់ប្រាក់ចាស់ដែលគ្មានអត្រា នៅតែបំលែងដូចមុន', () => {
  const { spay } = page()([], [{ id: 'p1', amt: 4100000, fx: 0 }]);
  assert.deepStrictEqual(spay, [{ id: 'p1', amt: 4000000, fx: 4000 }]);
});
