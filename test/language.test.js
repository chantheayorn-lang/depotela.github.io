'use strict';
// ភាសាប្រព័ន្ធ (ខ្មែរ / English)៖ ការកំណត់ក្នុង server (ម្ចាស់ប៉ុណ្ណោះ) និងការបកប្រែក្នុង browser
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startWithOwner } = require('./helpers');

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

test('ភាសាលំនាំដើមជាខ្មែរ ហើយ status និង state បង្ហាញភាសា', async () => {
  const st = await s.client()('GET', '/api/status');
  assert.equal(st.body.depot.lang, 'km'); // មុនចូលប្រើ ទំព័រ login ត្រូវដឹងភាសា
  const state = (await s.owner('GET', '/api/state')).body.state;
  assert.equal(state.depot.lang, 'km');
});

test('ម្ចាស់ប្តូរភាសាបាន រក្សាទុក ហើយអ្នកដែលមិនទាន់ចូលប្រើក៏ឃើញដែរ', async () => {
  const r = await s.owner('POST', '/api/lang', { lang: 'en' });
  assert.equal(r.status, 200);
  assert.equal(r.body.depot.lang, 'en');
  assert.equal((await s.client()('GET', '/api/status')).body.depot.lang, 'en');
  assert.equal((await s.owner('GET', '/api/state')).body.state.depot.lang, 'en');
  // ការប្តូរភាសាមិនប៉ះឈ្មោះដេប៉ូ
  assert.ok(r.body.depot.name);
  assert.equal((await s.owner('POST', '/api/lang', { lang: 'km' })).body.depot.lang, 'km');
});

test('ភាសាមិនស្គាល់ត្រូវបដិសេធ ហើយអ្នកមិនទាន់ចូលប្រើប្តូរមិនបាន', async () => {
  assert.equal((await s.owner('POST', '/api/lang', { lang: 'fr' })).status, 400);
  assert.equal((await s.owner('POST', '/api/lang', {})).status, 400);
  assert.equal((await s.client()('POST', '/api/lang', { lang: 'en' })).status, 401);
  assert.equal((await s.owner('GET', '/api/status')).body.depot.lang, 'km'); // ការបដិសេធមិនប្តូរអ្វី
});

test('ប្តូរឈ្មោះដេប៉ូ មិនប្តូរភាសាវិញ (ចម្លើយត្រូវមាន lang)', async () => {
  await s.owner('POST', '/api/lang', { lang: 'en' });
  const r = await s.owner('POST', '/api/depot', { name: 'Depot X', sub: '' });
  assert.equal(r.body.depot.lang, 'en');
  await s.owner('POST', '/api/lang', { lang: 'km' });
});

test('ការប្តូរភាសាត្រូវកត់ក្នុងប្រវត្តិសកម្មភាព', async () => {
  await s.owner('POST', '/api/lang', { lang: 'en' });
  const logs = (await s.owner('GET', '/api/state')).body.state.logs;
  assert.ok(logs.some((l) => JSON.stringify(l).includes('ប្តូរភាសាប្រព័ន្ធ')));
  await s.owner('POST', '/api/lang', { lang: 'km' });
});

// ផ្នែក browser៖ ផ្ទុក i18n.js + lang-en.js ក្នុង vm (មិនត្រូវការ DOM សម្រាប់ trText)
const loadI18n = () => {
  const ctx = vm.createContext({});
  for (const f of ['i18n.js', 'lang-en.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  return (text, lang) => { ctx.__t = text; return vm.runInContext(`LANG = ${JSON.stringify(lang)}; trText(__t)`, ctx); };
};

test('trText៖ ខ្មែរមិនប្រែ English បកត្រឹមត្រូវ ហើយទិន្នន័យអ្នកប្រើមិនត្រូវបានបក', () => {
  const tr = loadI18n();
  assert.equal(tr('ការលក់', 'km'), 'ការលក់'); // ភាសាខ្មែរ = ដូចដើម
  assert.equal(tr('ការលក់', 'en'), 'Sales');
  assert.equal(tr('  ចាកចេញ ', 'en'), '  Log out '); // រក្សាចន្លោះដើម/ចុង
  assert.equal(tr('ម៉ាស៊ីន3', 'en'), 'Pump 3');
  assert.equal(tr('⚠ ស្តុកទាប ៖ ម៉ាស៊ូត សល់ 120 L (3%)', 'en'), '⚠ Low stock: Diesel — 120 L left (3%)');
  // ឈ្មោះអតិថិជន/ចំណាំ មិនមានក្នុងតារាង = នៅដដែល ទោះមានពាក្យក្នុងតារាងនៅខាងក្នុង
  assert.equal(tr('សុខា', 'en'), 'សុខា');
  assert.equal(tr('សុខា លក់ ម៉ាស៊ូត', 'en'), 'សុខា លក់ ម៉ាស៊ូត');
  assert.equal(tr('Customer A', 'en'), 'Customer A'); // គ្មានអក្សរខ្មែរ = មិនប៉ះ
});

test('ឈ្មោះគ្រប់ទំព័រក្នុងម៉ឺនុយ និងប៊ូតុងសំខាន់ៗ មានការបកប្រែ', () => {
  const tr = loadI18n();
  const forms = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'forms.js'), 'utf8');
  const titles = [...forms.matchAll(/^\s*\['\w+', '[^']+', '([^']+)'\],?$/gm)].map((m) => m[1]);
  assert.ok(titles.length >= 14, 'រកឈ្មោះទំព័រមិនឃើញ');
  for (const t of titles) assert.notEqual(tr(t, 'en'), t, 'ខ្វះការបកប្រែ៖ ' + t);
  for (const t of ['រក្សាទុក', 'បោះបង់', 'លុប', 'ស្វែងរក', 'ចាកចេញ', 'អតិថិជន', 'វិធីបង់ប្រាក់', 'ស្លាកលេខរថយន្ត', 'ចំណាំ']) {
    assert.notEqual(tr(t, 'en'), t, 'ខ្វះការបកប្រែ៖ ' + t);
  }
});

test('ឃ្លាបកគ្រប់ឃ្លាមិនមានអក្សរខ្មែរសល់ (លើកលែងនិមិត្តសញ្ញា ៛) ហើយ regex គ្រប់ឃ្លាដំណើរការ', () => {
  const ctx = vm.createContext({});
  for (const f of ['i18n.js', 'lang-en.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const bad = vm.runInContext(`Object.entries(EN).filter(([k, v]) => /[ក-៿]/.test(v.replace(/៛/g, '')))`, ctx);
  assert.deepEqual(bad.map((x) => x[0]), []);
  const dup = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'lang-en.js'), 'utf8');
  const keys = [...dup.slice(dup.indexOf('const EN = {'), dup.indexOf('\n};')).matchAll(/^  ('(?:[^'\\]|\\.)*'): /gm)].map((m) => m[1]); // តារាង EN តែមួយ (EN_FIELD ជាតារាងផ្សេង)
  // កូនសោស្ទួនធ្វើឲ្យការបកក្រោយត្រួតមុន (JS អនុញ្ញាតស្ងាត់ៗ) ដូច្នេះហាម
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) != i), []);
});
