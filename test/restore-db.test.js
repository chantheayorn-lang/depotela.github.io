'use strict';
// ស្ដារពីឯកសារ Database (depot.db) ដែលបានទាញយក
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { startWithOwner, sale, adjust } = require('./helpers');

let s;
before(async () => {
  s = await startWithOwner();
  await s.owner('POST', '/api/sync', { ops: { adj: { up: [adjust('a1', 1000)] } } }); // ស្តុកសម្រាប់លក់
});
after(() => s.stop());

const sales = async (c) => (await c('GET', '/api/state')).body.state.sales.map((x) => x.id);
const login = async () => {
  const c = s.client();
  assert.equal((await c('POST', '/api/login', { username: 'owner', password: s.ownerPassword })).status, 200);
  return c;
};

test('ទាញយក depot.db រួចស្ដារវិញ៖ ទិន្នន័យក្រោយទាញយកត្រូវបាត់ ហើយចូលប្រើបាន', async () => {
  const sync = (c, id) => c('POST', '/api/sync', { ops: { sales: { up: [sale(id, 10)] } } });
  assert.equal((await sync(s.owner, 'keep1')).status, 200);
  const dl = await s.owner('GET', '/api/backup/db');
  assert.equal(dl.status, 200);
  assert.equal((await sync(s.owner, 'later')).status, 200);
  assert.deepEqual((await sales(s.owner)).sort(), ['keep1', 'later']);

  const r = await s.owner('POST', '/api/restore-db', dl.body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await s.owner('GET', '/api/state')).status, 401, 'ត្រូវចូលប្រើឡើងវិញ');
  assert.deepEqual(await sales(await login()), ['keep1']);
  assert.ok(fs.readdirSync(path.join(s.dir, 'backups')).some((f) => f.startsWith('before-')), 'ទុកច្បាប់មុនជំនួស');
  assert.ok(!fs.readdirSync(path.join(s.dir, 'backups')).some((f) => f.startsWith('restore-')), 'លុបឯកសារបណ្តោះអាសន្ន');
});

test('ឯកសារមិនមែន Database ត្រូវបដិសេធ ហើយទិន្នន័យមិនប្រែ', async () => {
  const c = await login();
  const before = await sales(c);
  for (const junk of [Buffer.from('hello world, not a database'), Buffer.alloc(200, 1)]) {
    assert.equal((await c('POST', '/api/restore-db', junk)).status, 400);
  }
  assert.deepEqual(await sales(c), before);
});

test('មានតែម្ចាស់ទេដែលស្ដារបាន', async () => {
  assert.equal((await s.client()('POST', '/api/restore-db', Buffer.alloc(200))).status, 401);
});
