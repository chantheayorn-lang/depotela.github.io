'use strict';
// ពាក្យសម្ងាត់ session និងសិទ្ធិ
const crypto = require('node:crypto');
const { NO_LOGIN, OWN, ALLP, OWNER_ONLY, PERM, IDLE_MS, MIN_PASSWORD } = require('./config');
const { E, sha, USER_RE } = require('./util');
const { db } = require('./db');
const { fromThisComputer } = require('./request-origin');

function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { algo: 'scrypt', salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') };
}
function checkPw(u, pw) {
  let a, b;
  if (u.algo === 'sha256') { a = Buffer.from(sha(u.salt + pw), 'hex'); b = Buffer.from(String(u.hash), 'hex'); }
  else { a = crypto.scryptSync(pw, u.salt, 64); b = Buffer.from(String(u.hash), 'hex'); }
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function setPw(id, pw) {
  const h = hashPw(pw);
  db.prepare('UPDATE users SET algo=?,salt=?,hash=? WHERE id=?').run(h.algo, h.salt, h.hash, id);
}
function pagesOf(u) {
  if (u.role === OWN) return ALLP;
  if (u.pages != null) { try { const a = JSON.parse(u.pages); if (Array.isArray(a)) return a; } catch (_) {} }
  return PERM[u.role] || [];
}
const can = (u, page) => u.role === OWN || (!OWNER_ONLY.includes(page) && pagesOf(u).includes(page));
const userOut = u => ({ id: u.id, name: u.name, user: u.username, role: u.role, on: u.active ? 'សកម្ម' : 'ផ្អាក', pg: u.pages != null ? pagesOf(u) : undefined });

function parseCookie(req) {
  const o = {};
  for (const p of String(req.headers.cookie || '').split(';')) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  return o;
}
function authUser(req) {
  if (NO_LOGIN && !fromThisComputer(req)) return null; // បិទ login ប្រើបានតែបើកផ្ទាល់លើកុំព្យូទ័រនេះ
  if (NO_LOGIN) return db.prepare('SELECT * FROM users WHERE role=? AND active=1 ORDER BY rowid LIMIT 1').get(OWN) || null;
  const t = parseCookie(req).sid;
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return null;
  const h = sha(t);
  const r = db.prepare('SELECT s.last_seen, u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.active=1').get(h);
  if (!r) return null;
  const n = Date.now();
  if (n - r.last_seen > IDLE_MS) { db.prepare('DELETE FROM sessions WHERE token_hash=?').run(h); return null; }
  if (n - r.last_seen > 30000) db.prepare('UPDATE sessions SET last_seen=? WHERE token_hash=?').run(n, h);
  return r;
}
function startSession(req, res, userId) {
  const t = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE last_seen < ?').run(Date.now() - IDLE_MS);
  db.prepare('INSERT INTO sessions(token_hash,user_id,created_at,last_seen) VALUES(?,?,?,?)').run(sha(t), userId, Date.now(), Date.now());
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `sid=${t}; HttpOnly; SameSite=Lax; Path=/${secure}`);
}
const needAuth = req => { const u = authUser(req); if (!u) throw E(401, 'សូមចូលប្រើប្រព័ន្ធឡើងវិញ'); return u; };
const needOwner = req => { const u = needAuth(req); if (u.role !== OWN) throw E(403, 'សម្រាប់ម្ចាស់ប៉ុណ្ណោះ'); return u; };
const userCount = () => db.prepare('SELECT COUNT(*) n FROM users').get().n;

const fails = new Map(); // ip → {n, until}
function rate(ip) { const f = fails.get(ip); if (f && Date.now() < f.until) throw E(429, 'ព្យាយាមច្រើនពេក សូមរង់ចាំ ' + Math.ceil((f.until - Date.now()) / 1000) + ' វិនាទី'); }
function fail(ip) {
  const f = fails.get(ip) || { n: 0, until: 0, t: Date.now() };
  if (Date.now() - f.t > 60000) { f.n = 0; f.t = Date.now(); } // ចាប់ផ្តើមរាប់ថ្មីរាល់ ១ នាទី
  if (++f.n >= 8) { f.until = Date.now() + 60000; f.n = 0; }
  fails.set(ip, f);
}

function validCred(username, password) {
  if (!USER_RE.test(username || '')) throw E(400, 'ឈ្មោះចូលប្រើ ២–៤០ តួ (អក្សរ លេខ . _ - @ ប៉ុណ្ណោះ)');
  validPassword(password, username);
}
// ពាក្យសម្ងាត់ថ្មី (គណនីចាស់នៅតែចូលបានដូចមុន)
function validPassword(password, username) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD || password.length > 200) throw E(400, 'ពាក្យសម្ងាត់យ៉ាងតិច ៨តួ');
  if (/^(.)\1*$/.test(password) || password.toLowerCase() === String(username).toLowerCase()) throw E(400, 'ពាក្យសម្ងាត់ងាយទាយពេក (កុំប្រើតួដដែលៗ ឬដូចឈ្មោះចូលប្រើ)');
}

module.exports = { hashPw, checkPw, setPw, can, userOut, parseCookie, authUser, startSession, needAuth, needOwner, userCount, fails, rate, fail, validCred, validPassword };
