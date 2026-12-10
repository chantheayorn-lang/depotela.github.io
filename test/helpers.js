'use strict';
// ដំណើរការ server.js ពិត លើ Database បណ្តោះអាសន្ន (មិនប៉ះថត data/ ទេ)
const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const freePort = () => new Promise((ok, no) => {
  const s = net.createServer().on('error', no);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

async function startServer(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-test-'));
  const port = await freePort();
  const env = { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, NO_LOGIN: '', TRUST_PROXY: '', ...extra };
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: 'ignore' });
  const exited = new Promise(ok => child.once('exit', ok));
  const base = `http://127.0.0.1:${port}`;

  for (let i = 0; ; i++) {
    try { await fetch(base + '/api/status'); break; }
    catch (e) { if (i > 100) { child.kill(); throw e; } await new Promise(r => setTimeout(r, 50)); }
  }

  // អ្នកប្រើម្នាក់ = cookie មួយ
  function client() {
    let cookie = '';
    return async function call(method, url, body, headers) {
      const r = await fetch(base + url, {
        method,
        headers: { 'x-depot': '1', 'content-type': 'application/json', cookie, ...headers },
        body: body === undefined || Buffer.isBuffer(body) ? body : JSON.stringify(body), // Buffer = ឯកសារ binary
      });
      const set = r.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      const json = (r.headers.get('content-type') || '').includes('json');
      return { status: r.status, headers: r.headers, body: json ? await r.json() : Buffer.from(await r.arrayBuffer()) };
    };
  }

  async function stop() {
    child.kill();
    await exited;
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { base, client, stop, exited, dir };
}

const password = () => crypto.randomBytes(9).toString('base64url');

// server ថ្មី ដែលមានគណនីម្ចាស់ចូលរួចហើយ
async function startWithOwner(env) {
  const server = await startServer(env);
  const owner = server.client();
  const ownerPassword = password();
  await owner('POST', '/api/setup', { username: 'owner', password: ownerPassword });
  return { ...server, owner, ownerPassword };
}

const sale = (id, liters) => ({ id, date: '2026-01-15', type: 'រាយ', fuel: 'f1', l: liters, p: 4200, pay: 'cash', cus: '', inv: '' });
const adjust = (id, liters) => ({ id, date: '2026-01-15', fuel: 'f1', l: liters, note: '' });

module.exports = { startServer, startWithOwner, password, sale, adjust };
