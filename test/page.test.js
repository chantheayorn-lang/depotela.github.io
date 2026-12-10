'use strict';
// កូដទំព័រ៖ ការរក្សាទុករង់ចាំ server ហើយតារាងវែងមិនកាត់ជួរចោល
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function page(fetch) {
  const ctx = vm.createContext({ fetch, setTimeout: () => 0, clearTimeout: () => {}, render: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  }
  return (code) => vm.runInContext(code, ctx);
}
const reply = (status, body) => Promise.resolve({ ok: status < 400, status, json: async () => body });
const ADD = (id) => `S.exp.push({ id: '${id}', amt: 1 }); save()`;

test('save() ប្រាប់ជោគជ័យតែពេល server ទទួល', async () => {
  const run = page(() => reply(200, { rev: 2, prev: 1 }));
  run('snap()');
  assert.strictEqual(await run(ADD('e1')), '');
});

test('ភ្ជាប់ server មិនបាន៖ ប្រាប់កំហុស ហើយមិនទុកកំណត់ត្រាដែលមិនទាន់រក្សាទុក', async () => {
  const run = page(() => Promise.reject(new Error('offline')));
  run('snap()');
  const first = run(ADD('e1'));
  const second = run(ADD('e2')); // ចុចរក្សាទុកទៀត ពេលមុននៅមិនទាន់ចប់
  assert.notStrictEqual(await first, '');
  assert.notStrictEqual(await second, '');
  assert.strictEqual(run('S.exp.length'), 0);
});

test('server បដិសេធ៖ save() ត្រឡប់សាររបស់ server', async () => {
  const run = page((url) => (url.endsWith('sync') ? reply(409, { error: 'ស្តុកមិនគ្រប់' }) : reply(200, { state: {}, rev: 1 })));
  run('snap()');
  assert.strictEqual(await run(ADD('e1')), 'ស្តុកមិនគ្រប់');
});

test('ប្រវត្តិជំពាក់មានគ្រប់ជួរសម្រាប់ទាញយក ទោះអេក្រង់បង្ហាញតែ ៣១', () => {
  const run = page();
  const html = run(`
    S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត' }];
    S.cus = [{ id: 'c1', name: 'A' }];
    S.sales = Array.from({ length: 600 }, (_, i) => ({ id: 's' + i, date: '2026-01-15', fuel: 'f1', cus: 'c1', pay: 'debt', l: 1, p: 1, type: 'រាយ' }));
    T(['x'], S.sales.map((s) => [s.id]))`);
  assert.strictEqual(html.match(/<tr>/g).length, 32); // ក្បាលតារាង + ៣១
  assert.strictEqual(html.match(/<tr hidden>/g).length, 569);
  const card = run('V.cus()');
  assert.strictEqual(card.match(/<tr hidden>/g).length, 569);
});
