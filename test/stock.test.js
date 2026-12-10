'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { startWithOwner, sale, adjust } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

const sync = async ops => (await s.owner('POST', '/api/sync', { ops })).status;
const sales = async () => (await s.owner('GET', '/api/state')).body.state.sales;

// តេស្តខាងក្រោមដំណើរការតាមលំដាប់ លើស្តុកតែមួយ
test('លក់ពេលគ្មានស្តុក ត្រូវបដិសេធ', async () => {
  assert.equal(await sync({ sales: { up: [sale('s1', 10)] } }), 409);
});

test('លក់ក្នុងស្តុកបាន តែលើសមិនបាន', async () => {
  assert.equal(await sync({ adj: { up: [adjust('a1', 100)] } }), 200);
  assert.equal(await sync({ sales: { up: [sale('s1', 60.5)] } }), 200);
  assert.equal(await sync({ sales: { up: [sale('s2', 40)] } }), 409);
});

test('ការលក់ច្រើនក្នុងសំណើតែមួយ ដែលលើសស្តុក មិនរក្សាទុកទាំងអស់', async () => {
  assert.equal(await sync({ sales: { up: [sale('s3', 30), sale('s4', 30)] } }), 409);
  assert.equal((await sales()).length, 1);
});

test('កែ និងលុបការលក់', async () => {
  assert.equal(await sync({ sales: { up: [sale('s5', 39.5)] } }), 200); // អស់ស្តុកគត់
  assert.equal(await sync({ sales: { up: [sale('s5', 50)] } }), 409);
  assert.equal(await sync({ sales: { up: [sale('s5', 20)] } }), 200);
  assert.equal(await sync({ sales: { del: ['s5'] } }), 200);
});

test('កែតម្រូវស្តុកដែលធ្វើឲ្យស្តុកអវិជ្ជមាន ត្រូវបដិសេធ ហើយដកបានតែក្នុងស្តុកដែលមាន', async () => {
  assert.equal(await sync({ adj: { up: [adjust('a2', -90)] } }), 409); // ស្តុកសល់ 39.5
  assert.equal(await sync({ adj: { up: [adjust('a2', -39.5)] } }), 200);
  assert.equal(await sync({ adj: { del: ['a2'] } }), 200); // បន្ថែមស្តុកវិញ មិនត្រូវរារាំង
});

test('ស្តុកអវិជ្ជមានស្រាប់ (ទិន្នន័យចាស់) នៅតែកែបន្ថយការលក់បាន', async () => {
  // ទិន្នន័យចាស់ដែលអវិជ្ជមានស្រាប់ មិនអាចបង្កើតតាម API បានទៀតទេ ដូច្នេះដាក់ចូលផ្ទាល់ក្នុង Database
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(require('node:path').join(s.dir, 'depot.db'));
  db.exec("INSERT INTO stock_adjustments(id, adj_date, fuel_id, liters) VALUES('legacy', '2026-01-15', 'f1', -90)");
  db.close();
  assert.equal(await sync({ sales: { up: [sale('s1', 55)] } }), 200); // 60.5 → 55 ថយ ស្តុកប្រសើរឡើង
  assert.equal(await sync({ sales: { up: [sale('s1', 60)] } }), 409); // កើនទៀត ត្រូវបដិសេធ
});
