'use strict';
// ស្តុកមិនឲ្យលើសចំណុះធុង (ការទិញចូល និងកែតម្រូវស្តុក +)
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { startWithOwner, adjust } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

const sync = async (ops) => (await s.owner('POST', '/api/sync', { ops }));
const state = async () => (await s.owner('GET', '/api/state')).body.state;
const buy = (id, l, st = 'ទទួលរួច') => ({ id, date: '2026-01-15', sup: 'sup00001', fuel: 'f1', inv: '', l, p: 3000, paid: 0, t: l / 1000, tp: 3000000, fx: 4000, st });

test('ទិញចូលលើសចំណុះធុង ត្រូវបដិសេធ ហើយក្នុងចំណុះបាន', async () => {
  const st = await state();
  const f1 = st.fuels.find((f) => f.id == 'f1');
  await sync({ sup: { up: [{ id: 'sup00001', name: 'S', tel: '', addr: '', od: 0 }] } });
  // ចំណុះ 1000 L ស្តុកដើម 0
  assert.equal((await sync({ fuels: { up: [{ ...f1, cap: 1000, open: 0 }] } })).status, 200);
  assert.equal((await sync({ buy: { up: [buy('b1', 600)] } })).status, 200);
  const over = await sync({ buy: { up: [buy('b2', 500)] } }); // 600 + 500 > 1000
  assert.equal(over.status, 409);
  assert.match(over.body.error, /លើសចំណុះធុង/);
  assert.equal((await sync({ buy: { up: [buy('b2', 400)] } })).status, 200); // ពេញ 1000 ត្រូវ
});

test('បញ្ជាទិញមិនរាប់ ទាល់តែទទួលទំនិញ ហើយកែតម្រូវ + ក៏មិនលើស', async () => {
  assert.equal((await sync({ buy: { up: [buy('b3', 300, 'បញ្ជាទិញ')] } })).status, 200); // មិនទាន់ទទួល
  assert.equal((await sync({ buy: { up: [buy('b3', 300)] } })).status, 409); // ទទួល → លើស
  assert.equal((await sync({ adj: { up: [adjust('a9', 1)] } })).status, 409); // កែតម្រូវ + ពេលពេញ
  assert.equal((await sync({ adj: { up: [adjust('a9', -50)] } })).status, 200); // ដកបាន
});
