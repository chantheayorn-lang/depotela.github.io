'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const temp = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-backup-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

// ដំណើរការកូដតូចមួយជាមួយ module backup លើ Database បណ្តោះអាសន្ន
function run(dataDir, code, env = {}) {
  const script = `const { autoBackup } = require('./src/backup'); const { db } = require('./src/db'); ${code}`;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: root, encoding: 'utf8', env: { ...process.env, DATA_DIR: dataDir, BACKUP_COPY_DIR: '', ...env } });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout + r.stderr;
}
const rate = file => `const { DatabaseSync } = require('node:sqlite'); const d = new DatabaseSync(${JSON.stringify(file)}); console.log(d.prepare("SELECT value FROM settings WHERE key='fx'").get()?.value); d.close();`;
const setRate = v => `db.prepare("INSERT INTO settings(key,value) VALUES('fx','${v}') ON CONFLICT(key) DO UPDATE SET value=excluded.value").run();`;
const read = (data, file) => run(data, rate(file)).trim();
const dailyFiles = dir => fs.readdirSync(dir).filter(f => /^depot-\d{4}/.test(f));

test('ច្បាប់ latest ទាន់សម័យ ចំណែកច្បាប់ដើមថ្ងៃមិនត្រូវសរសេរជាន់ ទាំងក្នុងកុំព្យូទ័រ និងថតទីពីរ', t => {
  const data = temp(t), drive = temp(t);
  fs.writeFileSync(path.join(data, 'backup-folder.txt'), '﻿"' + drive + '"\r\n'); // ដូច Notepad រក្សាទុក
  run(data, `${setRate(4001)} autoBackup(); ${setRate(4002)} autoBackup();`);
  for (const dir of [path.join(data, 'backups'), drive]) {
    assert.equal(read(data, path.join(dir, 'depot-latest.db')), '4002', dir);
    assert.equal(dailyFiles(dir).length, 1, dir);
    assert.equal(read(data, path.join(dir, dailyFiles(dir)[0])), '4001', dir);
    assert.ok(!fs.readdirSync(dir).some(f => f.endsWith('.tmp')));
  }
});

test('ថតទីពីរបាត់ ឬ Drive មិនបើក៖ backup ក្នុងកុំព្យូទ័រនៅតែធ្វើបាន ហើយមានការព្រមាន', t => {
  const data = temp(t);
  const out = run(data, 'autoBackup();', { BACKUP_COPY_DIR: path.join(data, 'no-such-folder') });
  assert.match(out, /⚠/);
  assert.ok(fs.existsSync(path.join(data, 'backups', 'depot-latest.db')));
  assert.ok(!fs.existsSync(path.join(data, 'no-such-folder')));
});

test('រក្សាច្បាប់ប្រចាំថ្ងៃតែ ៣០ ហើយមិនលុបឯកសារផ្សេងក្នុងថតទីពីរ', t => {
  const data = temp(t), drive = temp(t);
  for (let d = 1; d <= 35; d++) fs.writeFileSync(path.join(drive, `depot-2000-01-${String(d).padStart(2, '0')}.db`), '');
  fs.writeFileSync(path.join(drive, 'family-photo.jpg'), '');
  run(data, 'autoBackup();', { BACKUP_COPY_DIR: drive });
  assert.equal(dailyFiles(drive).length, 30);
  assert.ok(fs.existsSync(path.join(drive, 'family-photo.jpg')));
});
