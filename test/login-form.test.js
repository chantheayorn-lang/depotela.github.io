'use strict';
// ទម្រង់ចូលប្រើ និងបង្កើតគណនី ត្រូវតាមស្តង់ដារ (accessibility + password manager + សុវត្ថិភាព) ពិនិត្យពី source
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { startWithOwner } = require('./helpers');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const auth = read('js/auth.js');
const login = auth.slice(0, auth.indexOf('const lgErr'));

let s;
before(async () => { s = await startWithOwner(); });
after(() => s.stop());

test('label ភ្ជាប់ដោយ for/id ហើយវាលមាន autocomplete ត្រឹមត្រូវ', () => {
  // អនុគមន៍ជំនួយ uf/pf បង្កើត label for=id ជាមួយ input id ដូចគ្នាជានិច្ច
  assert.match(login, /<label for=\$\{id\}>\$\{label\}<\/label><input id=\$\{id\} name=\$\{name\} autocomplete=\$\{ac\}/);
  assert.match(login, /<label for=\$\{id\}>\$\{label\}<\/label><div class=pw><input id=\$\{id\} name=\$\{name\} type=password autocomplete=\$\{ac\}/);
  assert.match(login, /uf\('lgu', 'username', 'ឈ្មោះចូលប្រើ', 'username'\)/);
  assert.match(login, /pf\('lgp', 'password', 'ពាក្យសម្ងាត់', 'current-password'\)/); // ចូលប្រើ
  assert.match(login, /const NEWPW = 'new-password'/); // បង្កើតគណនី៖ password manager ផ្តល់ពាក្យសម្ងាត់ខ្លាំង
  assert.match(login, /autocapitalize=off/);
});

test('ទម្រង់ «បង្កើតថ្មី» ដាច់ដោយឡែក៖ ឈ្មោះបុគ្គលិក + ឈ្មោះចូលប្រើ + ពាក្យសម្ងាត់ពីរដង', () => {
  assert.match(login, /form data-register method=post novalidate/);
  assert.match(login, /<label for=rgn>ឈ្មោះបុគ្គលិក/);
  assert.match(login, /name=fullname autocomplete=name maxlength=60/);
  assert.match(login, /pf\('lgp2', 'password2', 'បញ្ជាក់ពាក្យសម្ងាត់', NEWPW\)/);
  assert.match(login, /data-reg=1>បង្កើតថ្មី<\/button>/); // ប៊ូតុងក្នុងទម្រង់ចូលប្រើ
  assert.match(login, /data-reg=0>← ត្រឡប់ទៅចូលប្រើ/); // ត្រឡប់ទៅវិញ
  assert.match(auth, /ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នា/); // ត្រួតពិនិត្យនៅ client មុនផ្ញើ
  assert.match(auth, /LGMSG = 'បានបង្កើតគណនី/); // សារជោគជ័យនៅលើទំព័រចូលប្រើ
});

test('form ប្រើ method=post (ពាក្យសម្ងាត់មិនចូល URL) novalidate និងសារកំហុស role=alert', () => {
  assert.match(login, /form data-login method=post novalidate/);
  assert.match(login, /id=lge role=alert hidden/);
  assert.ok(!/ onsubmit=| onclick=/.test(login), 'ហាម inline handler');
});

test('ប៊ូតុងបង្ហាញពាក្យសម្ងាត់មាន aria-label ហើយ toast ជា live region', () => {
  assert.match(login, /data-pwt aria-controls=\$\{id\} aria-pressed=false aria-label=/);
  assert.match(read('index.html'), /<div id="toast" role="status" aria-live="polite">/);
});

test('ប៊ូតុងត្រូវបិទពេលកំពុងផ្ញើ (ការពារចុចពីរដង) ហើយសារកំហុសបង្ហាញក្នុងទម្រង់', () => {
  assert.match(auth, /lgBusy\(fm, true\)/);
  assert.match(auth, /lgBusy\(fm, false\)/);
  assert.match(auth, /lgErr\(e\.message\)/);
});

test('server៖ ស្នើបង្កើតគណនីមានឈ្មោះបុគ្គលិក (ជម្រើស) ហើយលំនាំដើមជាឈ្មោះចូលប្រើ', async () => {
  const pw = 'Zx-' + Math.random().toString(36).slice(2) + '9Q';
  const c = s.client();
  assert.equal((await c('POST', '/api/register', { username: 'sok.sao', password: pw, name: '  សុខ សៅ ' })).status, 200);
  assert.equal((await c('POST', '/api/register', { username: 'plain.user', password: pw + 'a' })).status, 200);
  const users = (await s.owner('GET', '/api/state')).body.state.users;
  assert.equal(users.find((u) => u.user == 'sok.sao').name, 'សុខ សៅ'); // កាត់ដកឃ្លា
  assert.equal(users.find((u) => u.user == 'plain.user').name, 'plain.user'); // មិនបំពេញ = ឈ្មោះចូលប្រើ
  assert.equal((await c('POST', '/api/register', { username: 'long.name', password: pw, name: 'ក'.repeat(61) })).status, 400);
});
