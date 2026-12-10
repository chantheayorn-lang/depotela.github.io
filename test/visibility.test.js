'use strict';
// server ផ្ញើទិន្នន័យលុយតែឲ្យអ្នកដែលមានសិទ្ធិ
const test = require('node:test');
const assert = require('node:assert');
const { startWithOwner, password, sale, adjust } = require('./helpers');
const { localDate } = require('../src/util');

let server;
const login = async (username, role) => {
  const pw = password();
  await server.owner('POST', '/api/users', { name: username, username, password: pw, role, on: 'សកម្ម' });
  const who = server.client();
  await who('POST', '/api/login', { username, password: pw });
  return who;
};
const state = async (who) => (await who('GET', '/api/state')).body.state;

test.before(async () => {
  server = await startWithOwner({ BACKUP_COPY_DIR: '' });
  const date = '2026-01-01';
  const r = await server.owner('POST', '/api/sync', {
    ops: {
      sup: { up: [{ id: 'u1', name: 'sup', tel: '012' }] },
      cus: { up: [{ id: 'c1', name: 'cus', tel: '', kind: '', addr: '', od: 5000 }] },
      adj: { up: [adjust('a1', 50)] },
      buy: { up: [{ id: 'b1', date, inv: 'INV1', sup: 'u1', fuel: 'f1', l: 100, p: 3500, paid: 1000, t: 0.1, tp: 3500000, fx: 4000, st: 'ទទួលរួច' }] },
      spay: { up: [{ id: 'p1', date, sup: 'u1', amt: 4000, inv: '', ft: '', fx: 4000 }] },
      cpay: { up: [{ id: 'q1', date, cus: 'c1', amt: 100 }] },
      exp: { up: [{ id: 'e1', date, type: 'ចំណាយ', cat: 'x', amt: 10, note: '' }] },
    },
  });
  assert.strictEqual(r.status, 200);
});
test.after(() => server.stop());

test('បុគ្គលិកលក់ មិនទទួលបានតម្លៃទិញ អ្នកផ្គត់ផ្គង់ ចំណាយ ឬបំណុលអតិថិជន', async () => {
  const clerk = await login('clerk', 'បុគ្គលិកលក់');
  const s = await state(clerk);
  assert.deepStrictEqual([s.sup, s.spay, s.cpay, s.exp], [[], [], [], []]);
  assert.deepStrictEqual(s.buy[0], { id: 'b1', date: '2026-01-01', fuel: 'f1', l: 100, st: 'ទទួលរួច', inv: '', sup: '', p: 0, paid: 0, t: 0, tp: 0, fx: 0 });
  assert.deepStrictEqual([s.cus[0].name, s.cus[0].od], ['cus', 0]);
  // នៅតែលក់បាន ហើយទិន្នន័យពិតមិនត្រូវកែ
  assert.strictEqual((await clerk('POST', '/api/sync', { ops: { sales: { up: [{ ...sale('s1', 10), date: localDate() }] } } })).status, 200);
  const real = await state(server.owner);
  assert.deepStrictEqual([real.buy[0].p, real.cus[0].od], [3500, 5000]);
});

test('ម្ចាស់ អ្នកគ្រប់គ្រង និងគណនេយ្យករ ទទួលបានគ្រប់', async () => {
  for (const who of [server.owner, await login('boss', 'អ្នកគ្រប់គ្រង'), await login('acc', 'គណនេយ្យករ')]) {
    const s = await state(who);
    assert.deepStrictEqual([s.sup.length, s.spay.length, s.cpay.length, s.exp.length, s.buy[0].p, s.cus[0].od], [1, 1, 1, 1, 3500, 5000]);
  }
});

test('បុគ្គលិកលក់ ទទួលបានសរុបប្រាក់អតិថិជនសង (cin) ដោយគ្មានឈ្មោះអតិថិជន', async () => {
  const clerk = await login('clerk2', 'បុគ្គលិកលក់');
  const s = await state(clerk);
  assert.deepStrictEqual(s.cpay, []);
  assert.deepStrictEqual(s.cin, [{ date: '2026-01-01', pay: 'cash', amt: 100 }]);
  const boss = await state(server.owner);
  assert.deepStrictEqual(boss.cin, []); // អ្នកឃើញ cpay ពេញលេញ មិនត្រូវមានទិន្នន័យស្ទួន
});
