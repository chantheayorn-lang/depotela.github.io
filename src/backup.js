'use strict';
// បម្រុងទុក៖ ក្នុង data/backups និងចម្លងទៅថតទីពីរ (ឧ. Google Drive) បើបានកំណត់
const fs = require('node:fs');
const path = require('node:path');
const { DIR, BACKUPS } = require('./config');
const { db } = require('./db');
const { localDate } = require('./util');

const LATEST = 'depot-latest.db'; // ច្បាប់ថ្មីបំផុត (សរសេរជាន់រាល់ពេល)
const DAILY_RE = /^depot-\d{4}-\d{2}-\d{2}\.db$/; // ច្បាប់ដើមថ្ងៃ (រក្សា ៣០ ថ្ងៃ)
const KEEP_DAYS = 30;

function vacuumTo(file) { db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); }

// ថតទីពីរ៖ អថេរ BACKUP_COPY_DIR ឬបន្ទាត់ដំបូងក្នុង data/backup-folder.txt
function copyFolder() {
  let dir = process.env.BACKUP_COPY_DIR || '';
  if (!dir) {
    try { dir = fs.readFileSync(path.join(DIR, 'backup-folder.txt'), 'utf8'); } catch (_) { return ''; }
  }
  return dir.replace(/^﻿/, '').split(/\r?\n/)[0].trim().replace(/^"|"$/g, '');
}

// ច្បាប់ទុកមុនពេលជំនួស ឬលុបទិន្នន័យ (ការបម្រុងទុកស្វ័យប្រវត្តិមិនសរសេរជាន់ទេ) — រក្សា ១០ ចុងក្រោយ
const BEFORE_RE = /^before-.*\.db$/;
function safetyCopy() {
  vacuumTo(path.join(BACKUPS, `before-${new Date().toISOString().replace(/[:.]/g, '-')}.db`));
  const all = fs.readdirSync(BACKUPS).filter(x => BEFORE_RE.test(x)).sort();
  for (const x of all.slice(0, -10)) fs.unlinkSync(path.join(BACKUPS, x));
}

function prune(dir) {
  const all = fs.readdirSync(dir).filter(x => DAILY_RE.test(x)).sort();
  for (const x of all.slice(0, Math.max(0, all.length - KEEP_DAYS))) fs.unlinkSync(path.join(dir, x));
}

// សរសេរទៅឯកសារបណ្តោះអាសន្នជាមុន ដើម្បីកុំឲ្យខូចច្បាប់ចាស់ បើដាច់ពាក់កណ្តាល
function replaceFile(target, write) {
  const tmp = target + '.tmp';
  fs.rmSync(tmp, { force: true });
  write(tmp);
  fs.renameSync(tmp, target);
}

let lastProblem = '';
function report(problem) {
  if (problem && problem !== lastProblem) console.error(problem);
  if (!problem && lastProblem) console.log('ការចម្លង backup ដំណើរការវិញហើយ');
  lastProblem = problem;
}

function autoBackup() {
  const latest = path.join(BACKUPS, LATEST);
  const daily = `depot-${localDate()}.db`;
  try {
    replaceFile(latest, f => vacuumTo(f));
    if (!fs.existsSync(path.join(BACKUPS, daily))) fs.copyFileSync(latest, path.join(BACKUPS, daily));
    prune(BACKUPS);
  } catch (e) { return console.error('បម្រុងទុកស្វ័យប្រវត្តិមិនបាន:', e.message); }

  const dir = copyFolder();
  if (!dir) return;
  try {
    if (!path.isAbsolute(dir) || !fs.statSync(dir).isDirectory()) throw new Error('មិនមែនជាថត');
    replaceFile(path.join(dir, LATEST), f => fs.copyFileSync(latest, f));
    if (!fs.existsSync(path.join(dir, daily))) replaceFile(path.join(dir, daily), f => fs.copyFileSync(path.join(BACKUPS, daily), f));
    prune(dir);
    report('');
  } catch (e) { report(`⚠ ចម្លង backup ទៅ "${dir}" មិនបាន (${e.code || e.message}) — backup ក្នុងកុំព្យូទ័រនៅតែមាន`); }
}

module.exports = { vacuumTo, safetyCopy, autoBackup, copyFolder };
