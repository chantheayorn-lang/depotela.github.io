'use strict';
// ទំព័រ «របៀបប្រើប្រាស់»
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({});
for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
const run = (code) => vm.runInContext(code, ctx);

test('ទំព័របង្រៀនមានក្នុងម៉ឺនុយ ហើយគ្រប់ប្រធានបទត្រូវនឹងទំព័រពិត', () => {
  assert.ok(run("PG.some((p) => p[0] == 'help')"));
  assert.deepEqual(run("HELP.filter((h) => !PG.some((p) => p[0] == h[0])).map((h) => h[0])"), []);
  assert.deepEqual(run("HELP.filter((h) => h.length < 3).map((h) => h[0])"), [], 'ប្រធានបទទទេ');
});

test('ទំព័របង្រៀនគ្រប់គណនីឃើញ ទោះមានសិទ្ធិតិចតួច', () => {
  const as = (role, pg) => run(`ME = { role: '${role}', pg: ${pg} }; ok('help')`);
  assert.ok(as('បុគ្គលិកលក់', '["dash"]'));
  assert.ok(as('គណនេយ្យករ', 'null'));
  assert.ok(as('ម្ចាស់', 'null'));
});
