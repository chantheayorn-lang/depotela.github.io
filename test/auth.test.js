'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { startWithOwner, password, sale, adjust } = require('./helpers');
const { localDate } = require('../src/util');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

test('បង្កើតគណនីម្ចាស់បានតែម្តង', async () => {
  const r = await s.client()('POST', '/api/setup', { username: 'second', password: password() });
  assert.equal(r.status, 409);
});

test('មិនទាន់ចូល មើលទិន្នន័យមិនបាន', async () => {
  assert.equal((await s.client()('GET', '/api/state')).status, 401);
});

test('ពាក្យសម្ងាត់ខុស ចូលមិនបាន ហើយត្រូវ ចូលបាន', async () => {
  const c = s.client();
  assert.equal((await c('POST', '/api/login', { username: 'owner', password: password() })).status, 401);
  assert.equal((await c('POST', '/api/login', { username: 'owner', password: s.ownerPassword })).status, 200);
  assert.equal((await c('GET', '/api/state')).status, 200);
});

test('គណនីស្នើសុំថ្មី ត្រូវរង់ចាំម្ចាស់អនុម័ត', async () => {
  const c = s.client(), pw = password();
  assert.equal((await c('POST', '/api/register', { username: 'newbie', password: pw })).status, 200);
  assert.equal((await c('POST', '/api/login', { username: 'newbie', password: pw })).status, 403);
});

test('បុគ្គលិកលក់ កែបានតែអ្វីដែលមានសិទ្ធិ', async () => {
  const pw = password(), staff = s.client();
  await s.owner('POST', '/api/users', { username: 'seller', password: pw, name: 'អ្នកលក់', role: 'បុគ្គលិកលក់' });
  assert.equal((await staff('POST', '/api/login', { username: 'seller', password: pw })).status, 200);
  await s.owner('POST', '/api/sync', { ops: { adj: { up: [adjust('a1', 100)] } } });
  assert.equal((await staff('POST', '/api/sync', { ops: { sales: { up: [{ ...sale('s1', 5), date: localDate() }] } } })).status, 200);
  assert.equal((await staff('POST', '/api/sync', { ops: { sup: { up: [{ id: 'p1', name: 'x', tel: '' }] } } })).status, 403);
  assert.equal((await staff('GET', '/api/export')).status, 403);
  assert.equal((await staff('POST', '/api/reset', {})).status, 403);
  assert.equal((await staff('GET', '/api/state')).body.state.users.length, 1);
});

test('សំណើកែដែលគ្មាន header ឬមកពីគេហទំព័រផ្សេង ត្រូវបដិសេធ', async () => {
  assert.equal((await s.owner('POST', '/api/reset', {}, { 'x-depot': '0' })).status, 403);
  assert.equal((await s.owner('POST', '/api/reset', {}, { origin: 'http://example.test' })).status, 403);
});

test('ប្តូរពាក្យសម្ងាត់ ហើយចូលដោយពាក្យថ្មី', async () => {
  const pw = password(), next = password(), c = s.client();
  await s.owner('POST', '/api/users', { username: 'changer', password: pw, name: 'ក', role: 'គណនេយ្យករ' });
  await c('POST', '/api/login', { username: 'changer', password: pw });
  assert.equal((await c('POST', '/api/password', { old: password(), new: next })).status, 403);
  assert.equal((await c('POST', '/api/password', { old: pw, new: next })).status, 200);
  assert.equal((await s.client()('POST', '/api/login', { username: 'changer', password: next })).status, 200);
});
