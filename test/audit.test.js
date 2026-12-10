'use strict';
// ប្រវត្តិសកម្មភាព៖ server កត់ដោយខ្លួនឯង រាល់ការបន្ថែម កែ និងលុប
const test = require('node:test');
const assert = require('node:assert');
const { startWithOwner, sale, adjust } = require('./helpers');

let server;
const logs = async () => (await server.owner('GET', '/api/state')).body.state.logs.map((l) => l.a);
const sync = (ops, log) => server.owner('POST', '/api/sync', { ops, log });

test.before(async () => {
  server = await startWithOwner();
  await sync({ adj: { up: [adjust('a1', 100)] } });
});
test.after(() => server.stop());

test('បន្ថែម កែ និងលុបការលក់ ត្រូវបានកត់ ទោះ browser មិនផ្ញើប្រវត្តិ', async () => {
  const r = await sync({ sales: { up: [sale('s1', 10)] } }, []);
  assert.match(r.body.logs[0].a, /^បន្ថែម ការលក់ \[s1\].*ប្រេង ម៉ាស៊ូត.*លីត្រ 10/);
  assert.strictEqual(r.body.logs[0].u, 'owner');

  await sync({ sales: { up: [sale('s1', 4)] } });
  assert.match((await logs())[0], /^កែ ការលក់ \[s1\]៖ លីត្រ 10 → 4$/);

  await sync({ sales: { del: ['s1'] } }, []);
  assert.match((await logs())[0], /^លុប ការលក់ \[s1\].*លីត្រ 4.*តម្លៃ\/L 4200/);
});

test('អត្ថបទប្រវត្តិដែល browser ផ្ញើមក មិនត្រូវបានកត់', async () => {
  const before = await logs();
  await sync({}, ['ប្រវត្តិក្លែងក្លាយ']);
  assert.deepStrictEqual(await logs(), before);
});

test('ការរក្សាទុកដែលត្រូវបដិសេធ ឬគ្មានអ្វីប្រែ មិនបន្សល់ប្រវត្តិ', async () => {
  const before = await logs();
  assert.strictEqual((await sync({ sales: { up: [sale('s2', 1), sale('s3', 1000)] } })).status, 409);
  await sync({ adj: { up: [adjust('a1', 100)], del: ['nothing'] } });
  assert.deepStrictEqual(await logs(), before);
});
