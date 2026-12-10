'use strict';
// API និងទំព័រ
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ROOT, NO_LOGIN, BACKUPS, OWN, ROLES, ALLP, OWNER_ONLY, PERM } = require('./config');
const { E, uid, sha, now, sqlErr, localDate } = require('./util');
const { db, tx } = require('./db');
const { T, ORDER, conv, rowIn, stmts, touchesLocked } = require('./tables');
const { rev, bump, logAct, recentLogs } = require('./activity');
const { audit } = require('./audit');
const { hashPw, checkPw, setPw, can, userOut, parseCookie, authUser, startSession, needAuth, needOwner, userCount, fails, rate, fail, validCred, validPassword } = require('./auth');
const { buildState, seedFuels, getDepot, setDepot, setLang } = require('./store');
const { stockByFuel, checkStock } = require('./stock');
const { importData } = require('./import-data');
const { vacuumTo, safetyCopy } = require('./backup');
const { alive, touch } = require('./auto-exit');
const { checkSellerSale } = require('./seller-rules');
const { send, readBody, readRaw, CSP } = require('./http-util');
const { restoreDb } = require('./restore-db');
const { fromThisComputer, fromLocalNetwork, clientIp } = require('./request-origin');

const SETUP_LOCAL = 'ការដំឡើងលើកដំបូងធ្វើបានតែលើកុំព្យូទ័រដែលដំណើរការ server (http://localhost)';

// ថ្ងៃអនាគតមិនអនុញ្ញាតទេ (លើកលែងបញ្ជាទិញ និងថ្ងៃដែលមិនបានប្តូរ)។ ទុកលើស ១ ថ្ងៃ ព្រោះម៉ោង browser អាចខុសពី server
function checkFutureDate(key, values, old) {
  const limit = new Date(new Date(localDate() + 'T00:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
  const cols = Object.entries(T[key].c);
  const orderPending = key === 'buy' && values[cols.findIndex(([f]) => f === 'st') + 1] === 'បញ្ជាទិញ';
  cols.forEach(([, [col, ty]], i) => {
    if (ty === 'd' && values[i + 1] > limit && !orderPending && !(old && old[col] === values[i + 1] && !(key === 'buy' && old.status === 'បញ្ជាទិញ'))) throw E(400, 'ថ្ងៃមិនអាចជាថ្ងៃអនាគតទេ');
  });
}

async function route(req, res) {
  touch();
  const url = new URL(req.url, 'http://x');
  const p = url.pathname, m = req.method;
  if (m === 'GET' && (p === '/' || p === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': CSP });
    return res.end(fs.readFileSync(path.join(ROOT, 'public', 'index.html')));
  }
  let file; // CSS និង JavaScript របស់ទំព័រ (អនុញ្ញាតតែឈ្មោះសាមញ្ញក្នុង css/ និង js/)
  if (m === 'GET' && (file = p.match(/^\/(css|js)\/([a-z0-9-]+)\.\1$/))) {
    const full = path.join(ROOT, 'public', file[1], file[2] + '.' + file[1]);
    if (fs.existsSync(full)) {
      res.writeHead(200, { 'Content-Type': (file[1] === 'css' ? 'text/css' : 'text/javascript') + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(fs.readFileSync(full));
    }
  }
  if (m === 'GET' && (file = p.match(/^\/fonts\/([a-z0-9-]+)\.woff2$/))) { // font ក្នុង project
    const full = path.join(ROOT, 'public', 'fonts', file[1] + '.woff2');
    if (fs.existsSync(full)) {
      res.writeHead(200, { 'Content-Type': 'font/woff2', 'Cache-Control': 'max-age=31536000', 'X-Content-Type-Options': 'nosniff' });
      return res.end(fs.readFileSync(full));
    }
  }
  if (!p.startsWith('/api/')) return send(res, 404, { error: 'រកមិនឃើញ' });
  if (m !== 'GET' && m !== 'HEAD') {
    if (req.headers['x-depot'] !== '1') throw E(403, 'សំណើមិនត្រូវបានអនុញ្ញាត');
    const o = req.headers.origin;
    if (o) { let h; try { h = new URL(o).host; } catch (_) { h = ''; } if (h !== req.headers.host) throw E(403, 'សំណើមកពីគេហទំព័រផ្សេង'); }
  }
  const ip = clientIp(req);

  if (p === '/api/alive' && m === 'GET') return alive(req, res);
  if (p === '/api/status' && m === 'GET') {
    const u = authUser(req);
    return send(res, 200, { setup: userCount() === 0, me: u ? userOut(u) : null, rev: rev(), nologin: NO_LOGIN, depot: getDepot() }); // ឈ្មោះដេប៉ូបង្ហាញលើទំព័រ login ដែរ
  }
  if (p === '/api/setup' && m === 'POST') {
    if (userCount() > 0) throw E(409, 'មានគណនីរួចហើយ');
    if (!fromThisComputer(req)) throw E(403, SETUP_LOCAL);
    const b = await readBody(req, 1e5); validCred(b.username, b.password);
    const id = uid(), h = hashPw(b.password);
    db.prepare('INSERT INTO users(id,name,username,role,active,pages,algo,salt,hash,created_at) VALUES(?,?,?,?,1,NULL,?,?,?,?)').run(id, 'ម្ចាស់ដេប៉ូ', b.username, OWN, h.algo, h.salt, h.hash, now());
    logAct(b.username, 'បង្កើតគណនីម្ចាស់ដំបូង'); startSession(req, res, id); bump();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/login' && m === 'POST') {
    rate(ip);
    const b = await readBody(req, 1e5);
    const u = typeof b.username === 'string' && typeof b.password === 'string' ? db.prepare('SELECT * FROM users WHERE username=?').get(b.username.trim()) : null;
    const ok = u ? checkPw(u, b.password) : (crypto.scryptSync(String(b.password || ''), 'x', 64), false);
    if (!u || !ok) { fail(ip); logAct(String(b.username || '?').slice(0, 40), 'ចូលមិនបាន (ឈ្មោះ ឬពាក្យសម្ងាត់ខុស)'); throw E(401, 'ឈ្មោះ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ'); }
    if (!u.active) throw E(403, 'គណនីរង់ចាំការអនុម័តពីម្ចាស់');
    if (u.algo === 'sha256') setPw(u.id, b.password);
    fails.delete(ip); startSession(req, res, u.id); logAct(u.username, 'ចូលប្រព័ន្ធ');
    return send(res, 200, { ok: true });
  }
  if (p === '/api/logout' && m === 'POST') {
    const t = parseCookie(req).sid;
    if (t && /^[0-9a-f]{64}$/.test(t)) { const u = authUser(req); db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(t)); if (u) logAct(u.username, 'ចាកចេញ'); }
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    return send(res, 200, { ok: true });
  }
  if (p === '/api/register' && m === 'POST') {
    if (!fromLocalNetwork(req)) throw E(403, 'ការស្នើបង្កើតគណនីធ្វើបានតែក្នុង Wi-Fi ដេប៉ូ។ សូមឲ្យម្ចាស់បង្កើតគណនីជូន');
    rate(ip);
    if (userCount() === 0) throw E(409, 'សូមបង្កើតគណនីម្ចាស់ជាមុន');
    if (db.prepare('SELECT COUNT(*) n FROM users WHERE active=0').get().n >= 30) throw E(429, 'មានការស្នើច្រើនពេកកំពុងរង់ចាំ សូមទាក់ទងម្ចាស់');
    const b = await readBody(req, 1e5); validCred(b.username, b.password);
    const dn = String(b.name ?? '').trim() || b.username; // ឈ្មោះបុគ្គលិកដែលបង្ហាញ (ជម្រើស)
    if (dn.length > 60) throw E(400, 'ឈ្មោះវែងពេក (យ៉ាងច្រើន ៦០ តួ)');
    const h = hashPw(b.password);
    try { db.prepare("INSERT INTO users(id,name,username,role,active,pages,algo,salt,hash,created_at) VALUES(?,?,?,?,0,'[]',?,?,?,?)").run(uid(), dn, b.username, 'បុគ្គលិកលក់', h.algo, h.salt, h.hash, now()); }
    catch (e) { throw E(409, 'ឈ្មោះចូលប្រើនេះមានរួចហើយ'); }
    fail(ip); logAct(b.username, 'ស្នើសុំបង្កើតគណនី'); bump();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/import' && m === 'POST' && userCount() === 0) { // ស្ដារពីប្រព័ន្ធចាស់មុនបង្កើតគណនី
    if (!fromThisComputer(req)) throw E(403, SETUP_LOCAL);
    rate(ip); fail(ip);
    const r = importData(await readBody(req, 25e6)); bump(); logAct('system', 'នាំចូលទិន្នន័យពេលដំឡើងដំបូង');
    return send(res, 200, { ok: true, ...r });
  }

  const me = needAuth(req);

  if (p === '/api/rev' && m === 'GET') return send(res, 200, { rev: rev() });
  if (p === '/api/state' && m === 'GET') return send(res, 200, { me: userOut(me), rev: rev(), state: buildState(me) });

  if (p === '/api/fx' && m === 'POST') {
    if (!can(me, 'fx')) throw E(403, 'គ្មានសិទ្ធិកែអត្រាប្តូរប្រាក់');
    const b = await readBody(req, 1e4); const v = Math.round(Number(b.fx));
    if (!(v >= 1000 && v <= 100000)) throw E(400, 'អត្រាមិនត្រឹមត្រូវ');
    db.prepare("INSERT INTO settings(key,value) VALUES('fx',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(v));
    logAct(me.username, 'ប្តូរអត្រាប្តូរប្រាក់៖ ១ ដុល្លា = ' + v + '៛'); bump(); // ឲ្យឧបករណ៍ផ្សេងទាញអត្រាថ្មី
    return send(res, 200, { ok: true, fx: v });
  }
  if (p === '/api/depot' && m === 'POST') {
    needOwner(req);
    const b = await readBody(req, 1e4);
    const depot = { name: String(b.name ?? '').trim(), sub: String(b.sub ?? '').trim() };
    if (!depot.name) throw E(400, 'សូមបញ្ចូលឈ្មោះដេប៉ូ');
    if (depot.name.length > 60 || depot.sub.length > 60) throw E(400, 'ឈ្មោះវែងពេក (យ៉ាងច្រើន ៦០ តួ)');
    const old = getDepot();
    setDepot(depot);
    logAct(me.username, `ប្តូរឈ្មោះដេប៉ូ៖ ${old.name} ${old.sub} → ${depot.name} ${depot.sub}`); bump();
    return send(res, 200, { ok: true, depot: getDepot() }); // មាន lang ដើម្បីកុំឲ្យ client ប្តូរភាសាវិញ
  }
  if (p === '/api/lang' && m === 'POST') {
    needOwner(req);
    const b = await readBody(req, 1e3);
    if (b.lang !== 'km' && b.lang !== 'en') throw E(400, 'ភាសាមិនត្រឹមត្រូវ');
    const old = getDepot().lang;
    setLang(b.lang);
    logAct(me.username, `ប្តូរភាសាប្រព័ន្ធ៖ ${old} → ${b.lang}`); bump();
    return send(res, 200, { ok: true, depot: getDepot() });
  }
  if (p === '/api/sync' && m === 'POST') {
    const b = await readBody(req, 5e6);
    const ops = b.ops && typeof b.ops === 'object' ? b.ops : {};
    for (const k of Object.keys(ops)) {
      if (!T[k]) throw E(400, 'ប្រភេទទិន្នន័យមិនស្គាល់');
      if (!T[k].w.some(pg => can(me, pg))) throw E(403, 'គ្មានសិទ្ធិកែទិន្នន័យនេះ');
      const o = ops[k];
      if (!o || !(Array.isArray(o.up || []) && Array.isArray(o.del || [])) || (o.up || []).length > 5000 || (o.del || []).length > 5000) throw E(400, 'ទិន្នន័យមិនត្រឹមត្រូវ');
    }
    const locked = k => T[k].lock && !can(me, T[k].lock.page);
    const noPrice = () => E(403, 'គ្មានសិទ្ធិកែឈ្មោះ ឬតម្លៃប្រេង');
    try {
      tx(() => {
        const before = stockByFuel();
        for (const k of ORDER) {
          const o = ops[k]; if (!o) continue;
          for (const r of o.up || []) {
            const values = rowIn(T[k], r);
            if (locked(k) && touchesLocked(k, values)) throw noPrice();
            const old = stmts[k].get.get(values[0]);
            checkFutureDate(k, values, old);
            stmts[k].up.run(...values);
            const row = stmts[k].get.get(values[0]);
            if (k === 'sales') checkSellerSale(me, old, row); // បដិសេធ = ROLLBACK ទាំងសំណើ
            audit(me.username, k, old, row); // ក្នុង transaction ដូចគ្នា
          }
          if (locked(k) && (o.del || []).length) throw noPrice();
        }
        for (const k of [...ORDER].reverse()) {
          const o = ops[k]; if (!o) continue;
          for (const id of o.del || []) {
            const old = stmts[k].get.get(conv('id', id, 'id'));
            if (k === 'sales' && old) checkSellerSale(me, old);
            stmts[k].del.run(conv('id', id, 'id'));
            audit(me.username, k, old, null);
          }
        }
        checkStock(before); // បើមិនគ្រប់ ការរក្សាទុកទាំងអស់ក្នុងសំណើនេះត្រូវ ROLLBACK
      });
    } catch (e) { throw sqlErr(e); }
    const prev = rev();
    if (Object.keys(ops).length) bump();
    return send(res, 200, { ok: true, rev: rev(), prev, logs: me.role === OWN ? recentLogs() : undefined });
  }

  if (p === '/api/users' && m === 'POST') {
    needOwner(req);
    const b = await readBody(req, 1e5); validCred(b.username, b.password);
    if (!ROLES.includes(b.role)) throw E(400, 'តួនាទីមិនត្រឹមត្រូវ');
    const name = String(b.name || '').trim().slice(0, 100); if (!name) throw E(400, 'សូមបញ្ចូលឈ្មោះបុគ្គលិក');
    const h = hashPw(b.password);
    try { db.prepare('INSERT INTO users(id,name,username,role,active,pages,algo,salt,hash,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(uid(), name, b.username, b.role, b.on === 'ផ្អាក' ? 0 : 1, JSON.stringify(PERM[b.role].filter(x => !OWNER_ONLY.includes(x) || b.role === OWN)), h.algo, h.salt, h.hash, now()); }
    catch (e) { throw E(409, 'ឈ្មោះចូលប្រើនេះមានរួចហើយ'); }
    logAct(me.username, 'បង្កើតគណនី៖ ' + b.username); bump();
    return send(res, 200, { ok: true });
  }
  let mm;
  if ((mm = p.match(/^\/api\/users\/([A-Za-z0-9_-]{1,40})$/)) && (m === 'PATCH' || m === 'DELETE')) {
    needOwner(req);
    const t = db.prepare('SELECT * FROM users WHERE id=?').get(mm[1]);
    if (!t) throw E(404, 'រកមិនឃើញគណនី');
    const othersOwner = db.prepare('SELECT COUNT(*) n FROM users WHERE role=? AND active=1 AND id<>?').get(OWN, t.id).n;
    if (m === 'DELETE') {
      if (t.id === me.id) throw E(409, 'មិនអាចលុបគណនីដែលកំពុងប្រើ');
      if (t.role === OWN && t.active && !othersOwner) throw E(409, 'មិនអាចលុបម្ចាស់ចុងក្រោយ');
      db.prepare('DELETE FROM users WHERE id=?').run(t.id); logAct(me.username, 'លុបគណនី៖ ' + t.username); bump();
      return send(res, 200, { ok: true });
    }
    const b = await readBody(req, 1e5);
    let { name, role, active, pages } = { name: t.name, role: t.role, active: t.active, pages: t.pages };
    if (b.name !== undefined) { name = String(b.name).trim().slice(0, 100); if (!name) throw E(400, 'ឈ្មោះមិនត្រឹមត្រូវ'); }
    if (b.role !== undefined) { if (!ROLES.includes(b.role)) throw E(400, 'តួនាទីមិនត្រឹមត្រូវ'); role = b.role; }
    if (b.on !== undefined) active = b.on === 'សកម្ម' ? 1 : 0;
    if (b.pg !== undefined) { if (!Array.isArray(b.pg)) throw E(400, 'សិទ្ធិមិនត្រឹមត្រូវ'); pages = JSON.stringify(b.pg.filter(x => ALLP.includes(x) && !OWNER_ONLY.includes(x))); }
    if (t.id === me.id && (role !== OWN || !active)) throw E(409, 'មិនអាចផ្អាក ឬបន្ថយតួនាទីខ្លួនឯង');
    if (t.role === OWN && t.active && (role !== OWN || !active) && !othersOwner) throw E(409, 'ត្រូវមានម្ចាស់សកម្មយ៉ាងតិចម្នាក់');
    db.prepare('UPDATE users SET name=?,role=?,active=?,pages=? WHERE id=?').run(name, role, active, pages, t.id);
    if (!active) db.prepare('DELETE FROM sessions WHERE user_id=?').run(t.id);
    logAct(me.username, 'កែគណនី៖ ' + t.username); bump();
    return send(res, 200, { ok: true });
  }
  if (p === '/api/password' && m === 'POST') {
    const b = await readBody(req, 1e5);
    const target = b.target && b.target !== me.id ? db.prepare('SELECT * FROM users WHERE id=?').get(String(b.target)) : me;
    if (!target) throw E(404, 'រកមិនឃើញគណនី');
    validPassword(b.new, target.username);
    if (target.id !== me.id && me.role !== OWN) throw E(403, 'សម្រាប់ម្ចាស់ប៉ុណ្ណោះ');
    rate(ip);
    if (typeof b.old !== 'string' || !checkPw(me, b.old)) { fail(ip); throw E(403, 'ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ'); }
    setPw(target.id, b.new);
    const keep = sha(parseCookie(req).sid);
    db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(target.id, keep);
    logAct(me.username, 'ប្តូរពាក្យសម្ងាត់៖ ' + target.username);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/export' && m === 'GET') {
    needOwner(req);
    const s = buildState(me); delete s.users; delete s.logs;
    logAct(me.username, 'ចម្លងទិន្នន័យជា JSON');
    return send(res, 200, { app: 'depot-telachetuch', version: 2, exported_at: now(), ...s });
  }
  if (p === '/api/backup/db' && m === 'GET') {
    needOwner(req);
    const f = path.join(BACKUPS, `tmp-${uid()}.db`);
    vacuumTo(f);
    logAct(me.username, 'ទាញយកឯកសារ Database');
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="depot-${new Date().toISOString().slice(0, 10)}.db"`, 'Cache-Control': 'no-store' });
    const rs = fs.createReadStream(f);
    const done = () => fs.unlink(f, () => {});
    rs.on('close', done); res.on('close', () => { rs.destroy(); });
    return rs.pipe(res);
  }
  if (p === '/api/import' && m === 'POST') {
    needOwner(req);
    const r = importData(await readBody(req, 25e6)); bump();
    if (r.relogin) res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    logAct(me.username, 'ស្ដារទិន្នន័យពីអត្ថបទ');
    return send(res, 200, { ok: true, ...r });
  }
  if (p === '/api/restore-db' && m === 'POST') {
    needOwner(req);
    const r = restoreDb(await readRaw(req, 200e6)); bump();
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'); // គណនីអាចប្រែ ត្រូវចូលប្រើឡើងវិញ
    logAct(me.username, 'ស្ដារទិន្នន័យពីឯកសារ Database');
    return send(res, 200, { ok: true, ...r });
  }
  if (p === '/api/reset' && m === 'POST') {
    needOwner(req);
    // រក្សាការកំណត់ប្រេង (ឈ្មោះ តម្លៃ ទំហំស៊ីទែន លីត្រ/តោន) លុបតែកំណត់ត្រា ហើយដាក់ស្តុកដើមជា 0
    safetyCopy();
    tx(() => {
      for (const k of [...ORDER].reverse()) if (k !== 'fuels') db.exec(`DELETE FROM ${T[k].t}`);
      db.exec('UPDATE fuels SET opening_stock = 0');
      seedFuels();
    });
    logAct(me.username, 'លុបទិន្នន័យអាជីវកម្មទាំងអស់'); bump();
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: 'រកមិនឃើញ' });
}

module.exports = { route };
