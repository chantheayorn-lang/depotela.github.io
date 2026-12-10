'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { startServer, startWithOwner, password } = require('./helpers');

// header ដែល proxy/tunnel បន្ថែម (203.0.113.x = IP គំរូលើអ៊ីនធឺណិត)
const internet = (n = 5) => ({ 'x-forwarded-for': `203.0.113.${n}`, 'cf-connecting-ip': `203.0.113.${n}` });

// fetch មិនអនុញ្ញាតប្តូរ Host ដូច្នេះប្រើ node:http
const postWithHost = (base, url, host, body) => new Promise((ok, no) => {
  const req = http.request(base + url, { method: 'POST', headers: { host, 'x-depot': '1', 'content-type': 'application/json' } }, res => { res.resume(); ok(res.statusCode); });
  req.on('error', no);
  req.end(JSON.stringify(body));
});

test('អ្នកនៅអ៊ីនធឺណិត បង្កើតគណនីម្ចាស់ ឬនាំចូលទិន្នន័យដំបូងមិនបាន', async t => {
  const s = await startServer();
  t.after(() => s.stop());
  const c = s.client(), cred = { username: 'intruder', password: password() };
  assert.equal((await c('POST', '/api/setup', cred, internet())).status, 403);
  assert.equal((await c('POST', '/api/import', { fuels: [], sales: [] }, internet())).status, 403);
  assert.equal(await postWithHost(s.base, '/api/setup', 'depot.example.com', cred), 403);
  assert.equal((await c('POST', '/api/setup', cred)).status, 200); // លើកុំព្យូទ័រផ្ទាល់ បាន
});

test('ស្នើបង្កើតគណនីបានតែក្នុងបណ្តាញដេប៉ូ', async t => {
  const s = await startWithOwner();
  t.after(() => s.stop());
  const cred = { username: 'someone', password: password() };
  assert.equal((await s.client()('POST', '/api/register', cred, internet())).status, 403);
  assert.equal(await postWithHost(s.base, '/api/register', 'depot.example.com', cred), 403);
  assert.equal(await postWithHost(s.base, '/api/register', '192.168.1.10:3000', cred), 200);
});

test('ពាក្យសម្ងាត់ថ្មីត្រូវយ៉ាងតិច ៨តួ ហើយមិនងាយទាយ', async t => {
  const s = await startWithOwner();
  t.after(() => s.stop());
  const make = pw => s.owner('POST', '/api/users', { username: 'staffname', password: pw, name: 'ក', role: 'គណនេយ្យករ' });
  for (const weak of [password().slice(0, 7), 'a'.repeat(10), 'StaffName']) assert.equal((await make(weak)).status, 400);
  assert.equal((await s.owner('POST', '/api/password', { old: s.ownerPassword, new: password().slice(0, 7) })).status, 400);
  assert.equal((await make(password())).status, 200);
});

for (const [mode, label] of [['cloudflare', 'Cloudflare'], ['1', 'proxy ផ្សេង']]) {
  test(`នៅក្រោយ ${label} ការវាយខុសរបស់ម្នាក់ មិនរាំងអ្នកផ្សេង`, async t => {
    const s = await startWithOwner({ TRUST_PROXY: mode });
    t.after(() => s.stop());
    const login = (pw, n) => s.client()('POST', '/api/login', { username: 'owner', password: pw }, internet(n));
    for (let i = 0; i < 8; i++) assert.equal((await login(password(), 7)).status, 401);
    assert.equal((await login(s.ownerPassword, 7)).status, 429);
    assert.equal((await login(s.ownerPassword, 8)).status, 200);
  });
}

test('មិនបានកំណត់ TRUST_PROXY ការក្លែង header មិនជួយឲ្យទាយពាក្យសម្ងាត់បានច្រើនជាងមុន', async t => {
  const s = await startWithOwner();
  t.after(() => s.stop());
  const login = n => s.client()('POST', '/api/login', { username: 'owner', password: password() }, internet(n));
  for (let i = 0; i < 8; i++) await login(i);
  assert.equal((await login(99)).status, 429);
});

test('របៀបបិទ login មិនអនុញ្ញាតសំណើពីអ៊ីនធឺណិត', async t => {
  const s = await startServer({ NO_LOGIN: '1' });
  t.after(() => s.stop());
  assert.equal((await s.client()('GET', '/api/state')).status, 200);
  assert.equal((await s.client()('GET', '/api/state', undefined, internet())).status, 401);
  assert.equal((await s.client()('GET', '/api/export', undefined, internet())).status, 401);
});
