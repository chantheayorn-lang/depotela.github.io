'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { startWithOwner, sale, adjust } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

const state = async () => (await s.owner('GET', '/api/state')).body.state;

test('ប្រេងលំនាំដើមមាន ៤ ប្រភេទ', async () => {
  assert.deepEqual((await state()).fuels.map(f => f.id), ['f1', 'f2', 'f3', 'f4']);
});

test('ប្តូរអត្រា៖ រក្សាទុក កត់ប្រវត្តិ និងប្រាប់ឧបករណ៍ផ្សេង', async () => {
  const rev = (await s.owner('GET', '/api/rev')).body.rev;
  assert.equal((await s.owner('POST', '/api/fx', { fx: 4050 })).status, 200);
  assert.equal((await s.owner('GET', '/api/rev')).body.rev, rev + 1);
  const st = await state();
  assert.equal(st.fx, 4050);
  assert.ok(st.logs.some(l => l.a.includes('4050')));
  assert.equal((await s.owner('POST', '/api/fx', { fx: 5 })).status, 400);
});

test('ទិន្នន័យមិនត្រឹមត្រូវ ត្រូវបដិសេធ', async () => {
  const r = await s.owner('POST', '/api/sync', { ops: { adj: { up: [{ ...adjust('a9', 1), date: '2026-02-30' }] } } });
  assert.equal(r.status, 400);
});

test('នាំចេញ លុប រួចស្ដារវិញ', async () => {
  await s.owner('POST', '/api/sync', { ops: { adj: { up: [adjust('a1', 100)] }, sales: { up: [sale('s1', 25)] } } });
  const backup = (await s.owner('GET', '/api/export')).body;
  assert.equal((await s.owner('POST', '/api/reset', {})).status, 200);
  assert.equal((await state()).sales.length, 0);
  const r = await s.owner('POST', '/api/import', backup);
  assert.equal(r.status, 200);
  assert.equal(r.body.skipped, 0);
  assert.equal((await state()).sales[0].l, 25);
});

test('លុបទិន្នន័យ៖ រក្សាការកំណត់ប្រេង ហើយដាក់ស្តុកដើមជា 0', async () => {
  const gas = (await state()).fuels.find(f => f.id === 'f4');
  const up = [{ ...gas, price: 3500, cap: 30000, lpt: 1800, open: 500 }];
  assert.equal((await s.owner('POST', '/api/sync', { ops: { fuels: { up } } })).status, 200);
  assert.equal((await s.owner('POST', '/api/reset', {})).status, 200);
  const st = await state();
  assert.equal(st.sales.length, 0);
  assert.deepEqual(st.fuels.find(f => f.id === 'f4'), { ...up[0], open: 0 });
});

test('ទាញយកឯកសារ Database', async () => {
  const r = await s.owner('GET', '/api/backup/db');
  assert.equal(r.status, 200);
  assert.ok(r.body.subarray(0, 15).toString() === 'SQLite format 3');
});

test('ទំព័រ CSS JS និង font ទាំងអស់មកពី server ខ្លួនឯង (ប្រើបានដោយគ្មាន Internet)', async () => {
  const c = s.client();
  const page = await c('GET', '/');
  const html = page.body.toString();
  assert.doesNotMatch(html + page.headers.get('content-security-policy'), /https?:\/\//);
  const links = [...html.matchAll(/(?:src|href)="?([^"\s>]+\.(?:css|js))/g)].map(m => '/' + m[1]);
  assert.ok(links.includes('/css/fonts.css'));
  for (const url of links) assert.equal((await c('GET', url)).status, 200, url);
  const css = (await c('GET', '/css/fonts.css')).body.toString();
  const fonts = [...css.matchAll(/url\(\.\.(\/fonts\/[^)]+)\)/g)].map(m => m[1]);
  assert.equal(fonts.length, 3);
  for (const url of fonts) {
    const r = await c('GET', url);
    assert.equal(r.status, 200, url);
    assert.equal(r.body.subarray(0, 4).toString(), 'wOF2', url);
  }
});

test('ទំព័រដើមបើកបាន ហើយឯកសារ server មិនអាចទាញយកបាន', async () => {
  const c = s.client();
  assert.equal((await c('GET', '/')).status, 200);
  for (const url of ['/server.js', '/schema.sql', '/data/depot.db', '/..%2fserver.js', '/js/..%2f..%2fserver.js']) {
    assert.equal((await c('GET', url)).status, 404, url);
  }
});
