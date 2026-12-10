'use strict';
// ដេប៉ូតេលាចែទូច វាងក្រុង — server + SQLite (គ្មាន npm install ត្រូវការតែ Node.js 22.13 ឡើងទៅ)
// ចំណុចចាប់ផ្តើម។ កូដផ្សេងៗនៅក្នុងថត src/
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { PORT, NO_LOGIN, HOST, DIR, OWN } = require('./src/config');
const { uid, now, sqlErr } = require('./src/util');
const { db } = require('./src/db');
const { hashPw, userCount } = require('./src/auth');
const { seedFuels, getDepot } = require('./src/store');
const { autoBackup, copyFolder } = require('./src/backup');
const { send } = require('./src/http-util');
const { route } = require('./src/routes');
const { onIdle } = require('./src/auto-exit');

seedFuels();
if (NO_LOGIN && userCount() === 0) { // បង្កើតគណនីម្ចាស់លំនាំដើម (ពាក្យសម្ងាត់ចៃដន្យ មិនត្រូវការប្រើ)
  const h = hashPw(crypto.randomBytes(12).toString('hex'));
  db.prepare('INSERT INTO users(id,name,username,role,active,pages,algo,salt,hash,created_at) VALUES(?,?,?,?,1,NULL,?,?,?,?)').run(uid(), 'ម្ចាស់ដេប៉ូ', 'admin', OWN, h.algo, h.salt, h.hash, now());
}

const server = http.createServer((req, res) => {
  route(req, res).catch(e => {
    const err = e.status ? e : sqlErr(e);
    if (!err.status) console.error(e);
    if (res.headersSent) return res.end();
    send(res, err.status || 500, { error: err.status ? err.message : 'កំហុសក្នុង server' });
  });
});
server.listen(PORT, HOST, () => {
  console.log('\n⛽ ' + Object.values(getDepot()).join(' ').trim() + ' — server កំពុងដំណើរការ');
  console.log('   បើកក្នុង browser៖ http://localhost:' + PORT);
  if (HOST === '0.0.0.0') for (const l of Object.values(os.networkInterfaces()).flat()) if (l && l.family === 'IPv4' && !l.internal) console.log('   ឧបករណ៍ផ្សេងក្នុង Wi-Fi៖ http://' + l.address + ':' + PORT);
  if (NO_LOGIN) console.log('   ⚠ បិទ login — ចូលជាម្ចាស់ដោយស្វ័យប្រវត្តិ។ ប្រើបានតែលើកុំព្យូទ័រនេះប៉ុណ្ណោះ។ ដើម្បីបើក login វិញ សូមប្រើ start.bat');
  console.log('   Database៖ ' + path.join(DIR, 'depot.db'));
  console.log('   Backup ទីពីរ៖ ' + (copyFolder() || 'មិនទាន់កំណត់ (មើល README)') + '\n   (បិទ server ដោយចុច Ctrl+C)\n');
  autoBackup(); setInterval(autoBackup, 3600e3).unref();
});
// ពេលបិទ (Ctrl+C បិទបង្អួច ឬបិទទំព័រ) បម្រុងទុកម្តងចុងក្រោយ
const shutdown = () => { try { autoBackup(); db.close(); } catch (_) {} process.exit(0); };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, shutdown);
onIdle(shutdown);
