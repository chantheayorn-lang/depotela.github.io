'use strict';
// លេខកំណែទិន្នន័យ និងប្រវត្តិសកម្មភាព
const { now } = require('./util');
const { db } = require('./db');

let REV = 1; // កើនឡើងរាល់ពេលទិន្នន័យប្តូរ ដើម្បីឲ្យឧបករណ៍ផ្សេងដឹង
const rev = () => REV;
const bump = () => { REV++; };
function logAct(username, action) {
  db.prepare('INSERT INTO activity_log(at,username,action) VALUES(?,?,?)').run(now(), String(username).slice(0, 60), String(action).slice(0, 600));
  db.exec('DELETE FROM activity_log WHERE id < (SELECT MAX(id) FROM activity_log) - 50000');
}
const recentLogs = () => db.prepare('SELECT at,username,action FROM activity_log ORDER BY id DESC LIMIT 300').all().map(l => ({ t: l.at, u: l.username, a: l.action }));

module.exports = { rev, bump, logAct, recentLogs };
