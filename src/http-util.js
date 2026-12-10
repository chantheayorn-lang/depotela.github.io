'use strict';
// ជំនួយ HTTP
const { E } = require('./util');

function send(res, code, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(b);
}
function readBody(req, limit) {
  return new Promise((ok, no) => {
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > limit) { no(E(413, 'ទិន្នន័យធំពេក')); req.destroy(); } else ch.push(c); });
    req.on('end', () => { if (!n) return ok({}); try { ok(JSON.parse(Buffer.concat(ch).toString('utf8'))); } catch (_) { no(E(400, 'JSON មិនត្រឹមត្រូវ')); } });
    req.on('error', no);
  });
}
// អានតួសំណើជា Buffer (សម្រាប់ឯកសារ binary ដូចជា depot.db)
function readRaw(req, limit) {
  return new Promise((ok, no) => {
    let n = 0; const ch = [];
    req.on('data', c => { n += c.length; if (n > limit) { no(E(413, 'ឯកសារធំពេក')); req.destroy(); } else ch.push(c); });
    req.on('end', () => ok(Buffer.concat(ch)));
    req.on('error', no);
  });
}
// script-src 'self'៖ ដំណើរការតែឯកសារ .js របស់ server (កូដដែលបញ្ចូលក្នុង HTML មិនដំណើរការ)
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

module.exports = { send, readBody, readRaw, CSP };
