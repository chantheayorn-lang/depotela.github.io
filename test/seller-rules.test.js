'use strict';
// ការលក់របស់បុគ្គលិកលក់ ការបម្រុងទុកមុនជំនួសទិន្នន័យ និងប្រអប់តម្លៃទទេ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startWithOwner, password, sale, adjust } = require('./helpers');
const { localDate } = require('../src/util');

const today = (id, extra) => ({ ...sale(id, 10), date: localDate(), ...extra });
const sync = (who, sales) => who('POST', '/api/sync', { ops: { sales } });

test('បុគ្គលិកលក់៖ តែការលក់ថ្ងៃនេះ បញ្ចុះតម្លៃបានតែមិនលើស; ម្ចាស់នៅតែកែបាន', async () => {
  const server = await startWithOwner();
  try {
    await server.owner('POST', '/api/sync', { ops: { adj: { up: [adjust('a1', 1000)] }, sales: { up: [sale('old', 10)] } } });
    const pw = password();
    await server.owner('POST', '/api/users', { name: 'S', username: 'seller', password: pw, role: 'បុគ្គលិកលក់', on: 'សកម្ម' });
    const seller = server.client();
    await seller('POST', '/api/login', { username: 'seller', password: pw });

    assert.strictEqual((await sync(seller, { up: [today('n1')] })).status, 200);
    assert.strictEqual((await sync(seller, { up: [today('n1', { l: 5 })] })).status, 200);
    // តម្លៃម្ចាស់ = 4200៖ លក់រាយកែតម្លៃមិនបាន; លក់ដុំបញ្ចុះបាន តែលើស ឬ 0 មិនបាន
    assert.strictEqual((await sync(seller, { up: [today('n1', { p: 4100 })] })).status, 403);
    assert.strictEqual((await sync(seller, { up: [today('n1', { p: 4200 })] })).status, 200);
    assert.strictEqual((await sync(seller, { up: [today('w1', { type: 'ដុំ', p: 4100 })] })).status, 200);
    assert.strictEqual((await sync(seller, { up: [today('w2', { type: 'ដុំ', p: 4201 })] })).status, 403);
    assert.strictEqual((await sync(seller, { up: [today('w2', { type: 'ដុំ', p: 0 })] })).status, 403);
    assert.strictEqual((await sync(seller, { up: [sale('n3', 1)] })).status, 403); // ថ្ងៃចាស់
    assert.strictEqual((await sync(seller, { up: [today('old')] })).status, 403); // ប្តូរថ្ងៃការលក់ចាស់
    assert.strictEqual((await sync(seller, { del: ['old'] })).status, 403);
    assert.strictEqual((await sync(seller, { del: ['n1'] })).status, 200);
    assert.strictEqual((await sync(server.owner, { up: [{ ...sale('old', 10), p: 1 }] })).status, 200);
  } finally {
    await server.stop();
  }
});

test('ស្ដារ ឬលុបទិន្នន័យ ទុកច្បាប់ before- ជាមុន', async () => {
  const server = await startWithOwner();
  try {
    const download = async () => (await server.owner('GET', '/api/export')).body;
    assert.strictEqual((await server.owner('POST', '/api/import', await download())).status, 200);
    assert.strictEqual((await server.owner('POST', '/api/reset', {})).status, 200);
    const dir = path.join(server.dir, 'backups');
    assert.strictEqual(fs.readdirSync(dir).filter(f => f.startsWith('before-')).length, 2);
  } finally {
    await server.stop();
  }
});

test('លុបលេខក្នុងប្រអប់តម្លៃ មិនក្លាយជា 0', () => {
  const on = {};
  const ctx = vm.createContext({
    setTimeout: () => 0,
    clearTimeout: () => {},
    document: { querySelector: () => ({ style: {} }), addEventListener: (type, fn) => (on[type] ||= []).push(fn) },
  });
  for (const f of ['core.js', 'forms.js', 'ui.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  vm.runInContext("render = () => {}; S.fuels = [{ id: 'f1', price: 4200 }]", ctx);
  const type = value => on.change.forEach(fn => fn({ target: { value, dataset: { fid: 'f1', k: 'price' } } }));
  const price = () => vm.runInContext('S.fuels[0].price', ctx);
  type('');
  assert.strictEqual(price(), 4200);
  type('-5');
  assert.strictEqual(price(), 4200);
  type('4300');
  assert.strictEqual(price(), 4300);
});
