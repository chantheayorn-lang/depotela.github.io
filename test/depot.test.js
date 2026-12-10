'use strict';
// ការកែឈ្មោះដេប៉ូ
const test = require('node:test');
const assert = require('node:assert');
const { startWithOwner, password } = require('./helpers');

let server;
const status = async () => (await server.client()('GET', '/api/status')).body.depot;
test.before(async () => (server = await startWithOwner()));
test.after(() => server.stop());

test('ម្ចាស់ប្តូរឈ្មោះបាន ហើយទំព័រ login ឃើញឈ្មោះថ្មី', async () => {
  assert.deepStrictEqual(await status(), { name: 'ដេប៉ូតេលាចែទូច', sub: 'វាងក្រុង', lang: 'km' });
  const r = await server.owner('POST', '/api/depot', { name: '  ដេប៉ូថ្មី ', sub: '' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await status(), { name: 'ដេប៉ូថ្មី', sub: '', lang: 'km' });
  const state = (await server.owner('GET', '/api/state')).body.state;
  assert.deepStrictEqual(state.depot, { name: 'ដេប៉ូថ្មី', sub: '', lang: 'km' });
  assert.match(state.logs[0].a, /ប្តូរឈ្មោះដេប៉ូ.*ដេប៉ូថ្មី/);
});

test('ឈ្មោះទទេ ឬវែងពេក ត្រូវបដិសេធ', async () => {
  for (const body of [{ name: ' ' }, { name: 'x'.repeat(61) }, { name: 'ok', sub: 'x'.repeat(61) }]) {
    assert.strictEqual((await server.owner('POST', '/api/depot', body)).status, 400);
  }
});

test('អ្នកគ្រប់គ្រង ឬអ្នកមិនទាន់ចូល ប្តូរឈ្មោះមិនបាន', async () => {
  const pw = password();
  await server.owner('POST', '/api/users', { name: 'm', username: 'manager', password: pw, role: 'អ្នកគ្រប់គ្រង', on: 'សកម្ម' });
  const manager = server.client();
  await manager('POST', '/api/login', { username: 'manager', password: pw });
  assert.strictEqual((await manager('POST', '/api/depot', { name: 'x' })).status, 403);
  assert.strictEqual((await server.client()('POST', '/api/depot', { name: 'x' })).status, 401);
});
