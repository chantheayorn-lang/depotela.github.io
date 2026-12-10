'use strict';
// បុគ្គលិកលក់គ្មានការស្វែងរក ហើយឃើញតែការលក់ថ្ងៃនេះ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function render(role) {
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js', 'views.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  }
  return vm.runInContext(
    `ME = { role: '${role}' };
     S.fuels = [{ id: 'f1', name: 'x', price: 0, cost: 0, cap: 1, open: 0 }];
     S.sales = [{ id: 's1', date: '2020-01-01', fuel: 'f1', l: 1, p: 1, pay: 'cash', inv: 'OLD-INV' }];
     SM = '2020-01'; DN.m = '2020-01'; // ការស្វែងរកដែលអ្នកប្រើមុនទុកចោល
     [V.dash(), V.sales()]`,
    ctx,
  );
}
const SEARCH = /data-a=(dns|dnc|sms|smc)\b/;

test('បុគ្គលិកលក់ គ្មានប៊ូតុងស្វែងរក ហើយមិនឃើញការលក់ថ្ងៃមុន', () => {
  const [dash, sales] = render('បុគ្គលិកលក់');
  assert.doesNotMatch(dash + sales, SEARCH);
  assert.ok(!sales.includes('OLD-INV'));
});

test('ម្ចាស់នៅតែស្វែងរកបាន', () => {
  const [dash, sales] = render('ម្ចាស់');
  assert.match(dash, SEARCH);
  assert.match(sales, SEARCH);
  assert.ok(sales.includes('OLD-INV'));
});
