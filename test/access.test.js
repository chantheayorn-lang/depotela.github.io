'use strict';
// សិទ្ធិកែតម្លៃប្រេង និងការការពារកូដបញ្ចូលក្នុងទំព័រ (XSS)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startWithOwner, password } = require('./helpers');

let server, clerk;
const fuel = async () => (await server.owner('GET', '/api/state')).body.state.fuels.find((f) => f.id === 'f1');
const sync = (who, ops) => who('POST', '/api/sync', { ops: { fuels: ops } });

test.before(async () => {
  server = await startWithOwner();
  const pw = password();
  await server.owner('POST', '/api/users', { name: 'clerk', username: 'clerk', password: pw, role: 'បុគ្គលិកលក់', on: 'សកម្ម' });
  clerk = server.client();
  await clerk('POST', '/api/login', { username: 'clerk', password: pw });
});
test.after(() => server.stop());

test('បុគ្គលិកលក់ កែតម្លៃ ឬឈ្មោះប្រេង បន្ថែម ឬលុបប្រេង មិនបាន', async () => {
  const before = await fuel();
  for (const change of [{ price: 1 }, { cost: 1 }, { name: 'x' }, { id: 'f9', name: 'new' }]) {
    assert.strictEqual((await sync(clerk, { up: [{ ...before, ...change }] })).status, 403, JSON.stringify(change));
  }
  assert.strictEqual((await sync(clerk, { del: ['f1'] })).status, 403);
  assert.deepStrictEqual(await fuel(), before);
});

test('បុគ្គលិកលក់ នៅតែកែស្តុកដើម និងចំណុះធុងបាន; ម្ចាស់កែតម្លៃបាន', async () => {
  const before = await fuel();
  assert.strictEqual((await sync(clerk, { up: [{ ...before, open: 50, cap: 30000 }] })).status, 200);
  assert.strictEqual((await sync(server.owner, { up: [{ ...(await fuel()), price: 4300 }] })).status, 200);
  assert.strictEqual((await fuel()).price, 4300);
});

test('ទំព័រដើមមិនអនុញ្ញាត script ដែលបញ្ចូលក្នុង HTML', async () => {
  const csp = (await server.owner('GET', '/')).headers.get('content-security-policy');
  assert.match(csp, /script-src 'self';/);
  assert.doesNotMatch(csp, /(default|script)-src[^;]*unsafe-inline/);
});

test('ផ្ទាំងគ្រប់គ្រងបង្ហាញឈ្មោះប្រេងជាអត្ថបទ', () => {
  const ctx = vm.createContext({});
  for (const f of ['core.js', 'forms.js', 'views.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  }
  const html = vm.runInContext(`S.fuels = [{ id: 'f1', name: '<img src=x>', price: 0, cost: 0, cap: 1, open: 0 }]; V.dash()`, ctx);
  assert.ok(!html.includes('<img'));
});
