'use strict';
// ផ្ទាំងគ្រប់គ្រង៖ ប្រអប់ «ត្រូវពិនិត្យ» និងការលក់ថ្ងៃនេះ
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function dash(role, setup) {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  return vm.runInContext(`ME = { role: '${role}' }; S.fuels = [{ id: 'f1', name: 'D', price: 4000, cost: 3000, cap: 1000, open: 900, lpt: 1000 }]; ${setup}; V.dash()`, ctx);
}
const problems = `
  S.fuels[0].open = 100;
  S.meters = [{ id: 'm1', date: td(), shift: '<b>', pump: 1, fuel: 'f1', o: 0, e: 20, cash: 0, p: 4000 }];
  // ធនាគារ 15 L (60,000៛) មិនរាប់ជាសាច់ប្រាក់; សាច់ប្រាក់ 2.5 L = 10,000៛ កុងទ័រ 20 L ធៀបការលក់ 17.5 L → គួរបាន 11,429៛ ក្នុងដៃ 0 → ខ្វះ
  S.sales = [{ id: 's1', date: td(), fuel: 'f1', pump: 1, l: 15, p: 4000, pay: 'bank', cus: '' }, { id: 's2', date: td(), fuel: 'f1', pump: 1, l: 2.5, p: 4000, pay: 'cash', cus: '' }];
  S.buy = [{ id: 'b1', date: td(), fuel: 'f1', l: 500, p: 3000, paid: 0, st: 'បញ្ជាទិញ' }]`;

test('គ្មានបញ្ហា បង្ហាញថាគ្មានអ្វីត្រូវពិនិត្យ', () => {
  assert.match(dash('ម្ចាស់', ''), /គ្មានអ្វីត្រូវពិនិត្យ/);
});

test('បង្ហាញស្តុកទាប កុងទ័រខុស សាច់ប្រាក់ខ្វះ ការទិញរង់ចាំ និងលក់ថ្ងៃនេះ', () => {
  const html = dash('ម្ចាស់', problems);
  for (const text of ['ស្តុកទាប ៖ D', 'កុងទ័រខុសពីកំណត់ត្រាលក់', 'សាច់ប្រាក់វេនខ្វះ', '-11,429៛', 'ការបញ្ជាទិញមិនទាន់ទទួល ៖ 1']) assert.ok(html.includes(text), text);
  assert.match(html, /ធនាគារ \/ ABA<\/small><b>60,000៛/);
  assert.ok(!html.includes('· <b> ·'), 'ឈ្មោះវេនត្រូវ escape');
});

test('បុគ្គលិកលក់ មិនឃើញការបញ្ជាទិញ', () => {
  assert.ok(!dash('បុគ្គលិកលក់', problems).includes('ការបញ្ជាទិញមិនទាន់ទទួល'));
});

// អតិថិជនសងអស់ហើយ (ជំពាក់ = 0) មិនត្រូវបង្ហាញក្នុងប្រវត្តិជំពាក់តាមថ្ងៃ
test('ប្រវត្តិជំពាក់៖ លាក់អតិថិជនដែលជំពាក់ស្មើ ០', () => {
  const vm = require('node:vm');
  const ctx = vm.createContext({ fetch: () => {}, setTimeout: () => 0, clearTimeout: () => {}, render: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const html = vm.runInContext(`
    S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត' }];
    S.cus = [{ id: 'c1', name: 'សងអស់' }, { id: 'c2', name: 'នៅជំពាក់' }];
    const sale = (id, cus, l) => ({ id, date: '2026-01-15', fuel: 'f1', cus, pay: 'debt', l, p: 1000, type: 'រាយ' });
    S.sales = [sale('s1', 'c1', 5), sale('s2', 'c2', 5)];
    S.cpay = [{ id: 'p1', date: '2026-01-16', cus: 'c1', amt: 5000 }];
    V.cus()`, ctx);
  // ត្រួតពិនិត្យជួរតារាង (បញ្ជីជ្រើសអតិថិជនមានឈ្មោះទាំងអស់)
  const debt = html.slice(0, html.indexOf('ទូទាត់ប្រាក់សងពីអតិថិជន')); // តែតារាងប្រវត្តិជំពាក់
  assert.ok(debt.includes('<td>នៅជំពាក់</td>'));
  assert.ok(!debt.includes('<td>សងអស់</td>'));
});

test('សាច់ប្រាក់វេន៖ ការលក់ធនាគារ ជំពាក់ និងតម្លៃបញ្ចុះ មិនរាប់ជាខ្វះ', () => {
  const html = dash('ម្ចាស់', `
    S.meters = [{ id: 'm1', date: td(), shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 30, cash: 9000, p: 4000 }];
    S.sales = [
      { id: 's1', date: td(), fuel: 'f1', pump: 1, l: 10, p: 4000, pay: 'bank', cus: '' },
      { id: 's2', date: td(), fuel: 'f1', pump: 1, l: 10, p: 4000, pay: 'debt', cus: 'c1' },
      { id: 's3', date: td(), fuel: 'f1', pump: 1, l: 10, p: 900, pay: 'cash', cus: '' }, // បញ្ចុះតម្លៃ
    ]`);
  assert.ok(!html.includes('សាច់ប្រាក់វេនខ្វះ'), 'គួរបានតែ 9,000៛ ហើយបានគ្រប់');
});

test('សាច់ប្រាក់វេន៖ ម៉ាស៊ីនតែមួយច្រើនវេន ចែកតាមសមាមាត្រលីត្រ', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const due = vm.runInContext(`
    S.meters = [{ date: '2026-01-15', fuel: 'f1', pump: 1, o: 0, e: 10 }, { date: '2026-01-15', fuel: 'f1', pump: 1, o: 10, e: 40 }, { date: '2026-01-15', fuel: 'f2', pump: 2, o: 0, e: 5 }];
    S.sales = [{ date: '2026-01-15', fuel: 'f1', pump: 1, l: 40, p: 1000, pay: 'cash' }, { date: '2026-01-15', fuel: 'f1', pump: 1, l: 9, p: 1000, pay: 'bank' }, { date: '2026-01-16', fuel: 'f1', pump: 1, l: 5, p: 1000, pay: 'cash' }];
    S.meters.map((m) => Math.round(cashDue(m))).join()`, ctx);
  assert.strictEqual(due, '8163,24490,0'); // សាច់ប្រាក់ 40,000៛ ជាការលក់ 49 L ចែកតាមកុងទ័រ 10:30 (ភាពខុសលីត្រ ទៅឲ្យ «កុងទ័រខុស») ហើយម៉ាស៊ីន ២ គ្មានការលក់សាច់ប្រាក់
});

test('កុងទ័រ៖ ហាមកត់វេនជាន់ និងព្រមានពេលកុងទ័រដើមមិនត្រូវនឹងវេនមុន', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`
    S.fuels = [{ id: 'f1', name: 'D', price: 4000 }];
    S.meters = [{ id: 'm1', date: '2026-01-15', shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 100, cash: 0, p: 4000 }];
    const r = (o) => ({ id: 'new', date: '2026-01-15', shift: 'រសៀល', pump: 1, fuel: 'f1', o: 100, e: 150, cash: 0, ...o });
    [M.meters.v(r({ shift: 'ព្រឹក' })) ? 'dup' : 'ok', // វេនជាន់
     M.meters.v(r({})) ? 'warn' : 'ok', // ត្រូវនឹង 100
     M.meters.v(r({ o: 90 })) ? 'warn' : 'ok', // មិនត្រូវ ព្រមាន
     M.meters.v(r({ o: 90 })) ? 'warn' : 'ok', // បញ្ជាក់ហើយ
     M.meters.v(r({ pump: 2, o: 5 })) ? 'warn' : 'ok'].join()`, ctx); // ម៉ាស៊ីនថ្មី
  assert.strictEqual(out, 'dup,ok,warn,ok,ok');
});

test('សាច់ប្រាក់វេន៖ កុងទ័រ 50 L ការលក់ច្រើនជាងនេះ មិនបូកការលក់ទាំងអស់ដាក់លើវេនតែមួយ', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const due = vm.runInContext(`
    S.meters = [{ date: '2026-01-15', fuel: 'f1', pump: 1, o: 0, e: 50, p: 4500 }];
    S.sales = [{ date: '2026-01-15', fuel: 'f1', pump: 1, l: 579, p: 4500, pay: 'cash' }];
    Math.round(cashDue(S.meters[0]))`, ctx);
  assert.strictEqual(due, 225000); // 50 L × 4,500៛ មិនមែន 2,605,500៛
});

test('ទម្រង់លក់គ្មានម៉ាស៊ីន; ទម្រង់កុងទ័រត្រូវជ្រើសម៉ាស៊ីន', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`['sales', 'meters'].map((c) => { const f = M[c].f.find((x) => x.k == 'pump'); return c == 'sales' ? (f ? 'no' : 'none') : f.req && f.blank ? 'ok' : 'no'; }).join()`, ctx);
  assert.strictEqual(out, 'none,ok'); // ការលក់មិនមានម៉ាស៊ីន; កុងទ័រត្រូវជ្រើស
});

test('ផ្ទៀងផ្ទាត់ថ្ងៃតែមួយ៖ ញែកតាមប្រេង កំហុសពីរមិនលុបគ្នា', () => {
  const html = dash('ម្ចាស់', `
    S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត', price: 4000, cap: 0, open: 1000 }, { id: 'f2', name: 'សាំង', price: 4000, cap: 0, open: 1000 }];
    S.meters = [{ id: 'm1', date: td(), shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 60, cash: 0, p: 4000 }, { id: 'm2', date: td(), shift: 'ព្រឹក', pump: 2, fuel: 'f2', o: 0, e: 40, cash: 0, p: 4000 }];
    S.sales = [{ id: 's1', date: td(), fuel: 'f1', pump: 1, l: 40, p: 4000, pay: 'bank', cus: '' }, { id: 's2', date: td(), fuel: 'f2', pump: 2, l: 60, p: 4000, pay: 'bank', cus: '' }]`);
  // សរុបកុងទ័រ 100 = សរុបលក់ 100 តែប្រេងនីមួយៗខុស ±20
  assert.ok(html.includes('ម៉ាស៊ូត') && html.includes('20 L'), 'ម៉ាស៊ូតគួរខុស +20');
  assert.ok(html.includes('-20 L'), 'សាំងគួរខុស −20');
});

test('អតិថិជន៖ ហាមឈ្មោះជាន់ មានជួរជំពាក់នៅសល់ ហើយសរុបប្រវត្តិជំពាក់ស្របគ្នា', () => {
  const ctx = vm.createContext({ fetch: () => {}, setTimeout: () => 0, clearTimeout: () => {}, render: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`
    ME = { role: 'ម្ចាស់' };
    S.fuels = [{ id: 'f1', name: 'D', price: 1000 }];
    S.cus = [{ id: 'c1', name: 'Sok', od: 0 }];
    const sale = (id, date, l) => ({ id, date, fuel: 'f1', cus: 'c1', pay: 'debt', l, p: 1000, type: 'រាយ' });
    S.sales = [sale('s1', '2026-01-10', 10), sale('s2', '2026-02-10', 5)];
    S.cpay = [{ id: 'p1', date: '2026-02-11', cus: 'c1', amt: 12000 }];
    DHM = '2026-01';
    JSON.stringify({
      dupNew: !!M.cus.v({ id: 'x', name: ' sok ' }),
      dupSelf: !!M.cus.v({ id: 'c1', name: 'Sok' }),
      col: M.cus.c.find((c) => c[0] == 'ជំពាក់នៅសល់')[1](S.cus[0]).h,
      html: V.cus(),
    })`, ctx);
  const r = JSON.parse(out);
  assert.strictEqual(r.dupNew, true); // ឈ្មោះជាន់ (មិនប្រកាន់អក្សរធំតូច/ចន្លោះ)
  assert.strictEqual(r.dupSelf, false); // កែខ្លួនឯងបាន
  assert.match(r.col, /-3,000៛/); // 15,000 − 12,000
  // ខែ 01៖ ជំពាក់ 10,000 សងកាត់ 10,000 មុន (FIFO) នៅសល់ 0 — គិតលើជួរតែមួយ
  assert.match(r.html, /ទឹកប្រាក់ជំពាក់សរុប ៖ 10,000៛<\/b> · <b>ទឹកប្រាក់ជំពាក់ដែលនៅសល់ ៖ <span class="pos">0៛/);
});

test('បិទវេន៖ ទម្រង់មានម៉ោង ABA ពិត ជំពាក់ ហើយលម្អៀង ABA/ជំពាក់បង្ហាញ — បើទទេ', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`
    const keys = M.meters.f.map((f) => f.k).join();
    S.fuels = [{ id: 'f1', name: 'D', price: 1000 }];
    const m = (id, bank, debt) => ({ id, date: '2026-01-15', shift: id, fuel: 'f1', pump: 1, o: 0, e: 40, cash: 0, bank, debt }); // វេនផ្សេងគ្នា = ក្រុមផ្សេងគ្នា
    S.meters = [m('a', 10000, 5000), m('b', '', null)];
    S.sales = [{ date: '2026-01-15', fuel: 'f1', l: 20, p: 1000, pay: 'bank' }, { date: '2026-01-15', fuel: 'f1', l: 20, p: 1000, pay: 'debt' }];
    // ជួរ 'a' ជា 40/40 ទាំងពីរវេន៖ ចែកសមាមាត្រ (ក្នុងវេននីមួយ ៗ 40/40 × ទឹកប្រាក់ ÷ 40) — ប្រើ bank គួរបាន 20,000
    JSON.stringify({ keys, dev: M.meters.c.filter((c) => /ABA|ជំពាក់/.test(c[0])).map((c) => [c[0], c[1](S.meters[0]), c[1](S.meters[1])]) })`, ctx);
  const r = JSON.parse(out);
  assert.match(r.keys, /^date,shift,time,pump,fuel,o,e,cash,bank,debt,note$/);
  const col = (n) => r.dev.find((x) => x[0] == n);
  assert.strictEqual(col('ABA ពិត')[2], '—'); // ទទេ
  assert.strictEqual(col('លម្អៀង ABA')[2], '—'); // ទទេ → គ្មានលម្អៀង
  assert.match(col('លម្អៀង ABA')[1].h, /-5,000៛|-10,000៛/); // មានលម្អៀង
});

test('ផ្ទាំងគ្រប់គ្រង៖ ព្រមានលម្អៀង ABA និងជំពាក់ (ទាំងខ្វះ និងលើស) តែមិនព្រមានបើទទេ ឬត្រូវ', () => {
  const day = `S.fuels[0].open = 1000;
    S.sales = [{ id: 's1', date: td(), fuel: 'f1', pump: 1, l: 10, p: 4000, pay: 'bank', cus: '' }, { id: 's2', date: td(), fuel: 'f1', pump: 1, l: 5, p: 4000, pay: 'debt', cus: 'c1' }];`;
  const meter = (extra) => `S.meters = [{ id: 'm1', date: td(), shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 15, cash: 0, p: 4000, ${extra} }]`;
  const run = (extra) => dash('ម្ចាស់', day + meter(extra));
  const bad = run('bank: 30000, debt: 25000'); // ABA គួរ 40,000 ខ្វះ 10,000; ជំពាក់ គួរ 20,000 លើស 5,000
  assert.match(bad, /ABAវេនមិនត្រូវនឹងការលក់.*ខ្វះ 10,000៛/);
  assert.match(bad, /ជំពាក់វេនមិនត្រូវនឹងការលក់.*លើស 5,000៛/);
  const ok = run('bank: 40000, debt: 20000');
  assert.ok(!ok.includes('វេនមិនត្រូវនឹងការលក់'), 'ត្រូវ មិនព្រមាន');
  const blank = run("bank: '', debt: null");
  assert.ok(!blank.includes('វេនមិនត្រូវនឹងការលក់'), 'ទទេ មិនព្រមាន');
});

test('កាតផ្ទៀងផ្ទាត់៖ បំបែកលីត្រលក់រាយ និងលក់ដុំ', () => {
  const ctx = vm.createContext({ fetch: () => {}, setTimeout: () => 0, clearTimeout: () => {}, render: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const html = vm.runInContext(`
    ME = { role: 'ម្ចាស់' };
    S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត', price: 4000 }];
    S.meters = [{ id: 'm1', date: td(), shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 50, cash: 0, p: 4000 }];
    S.sales = [{ id: 's1', date: td(), type: 'រាយ', fuel: 'f1', l: 30, p: 4000, pay: 'cash' }, { id: 's2', date: td(), type: 'ដុំ', fuel: 'f1', l: 20, p: 3900, pay: 'cash' }];
    V.recon()`, ctx);
  assert.ok(html.includes('លក់រាយ (L)') && html.includes('លក់ដុំ (L)'));
  assert.match(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /ម៉ាស៊ូត 50 50 30 20 ✓/); // កុងទ័រ លក់ រាយ ដុំ
});

test('បិទវេន៖ បុគ្គលិកម្នាក់កាន់ពីរម៉ាស៊ីន គណនាលម្អៀងតាមវេន មិនតាមម៉ាស៊ីន', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js', 'views.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`
    ME = { role: 'ម្ចាស់' };
    S.fuels = [{ id: 'f1', name: 'ម៉ាស៊ូត', price: 1000, cap: 0, open: 1000 }, { id: 'f2', name: 'សាំង', price: 1000, cap: 0, open: 1000 }];
    // ពីរម៉ាស៊ីន វេនតែមួយ៖ ម៉ាស៊ូត 50 L សាំង 30 L ទាំងអស់ជាសាច់ប្រាក់ គួរបាន 80,000៛ ។ លុយសរុប 80,000៛ ដាក់ក្នុងជួរតែមួយ
    S.meters = [
      { id: 'a', date: td(), shift: 'ព្រឹក', pump: 1, fuel: 'f1', o: 0, e: 50, cash: 80000, p: 1000 },
      { id: 'b', date: td(), shift: 'ព្រឹក', pump: 2, fuel: 'f2', o: 0, e: 30, cash: 0, p: 1000 },
    ];
    S.sales = [{ id: 's1', date: td(), fuel: 'f1', l: 50, p: 1000, pay: 'cash', cus: '' }, { id: 's2', date: td(), fuel: 'f2', l: 30, p: 1000, pay: 'cash', cus: '' }];
    JSON.stringify({ dev: S.meters.map(shiftDev), first: grpCell(S.meters[0], 0), second: grpCell(S.meters[1], 0), dash: V.dash() })`, ctx);
  const r = JSON.parse(out);
  assert.deepStrictEqual(r.dev, [0, 0]); // ទាំងពីរជួរ ជាលម្អៀងរបស់វេន = 0
  assert.ok(r.first.h.includes('សរុបវេន'));
  assert.strictEqual(r.second, '〃');
  assert.ok(!r.dash.includes('សាច់ប្រាក់វេនខ្វះ'), 'មិនព្រមានខុស');
});

test('ទម្រង់ទិញ៖ ហាមស្តុកលើសចំណុះធុង (ទទួលរួចតែប៉ុណ្ណោះ) ចំណុះ 0 = មិនកំណត់', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  for (const f of ['core.js', 'forms.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  const out = vm.runInContext(`
    S.fuels = [{ id: 'f1', name: 'D', price: 1000, cap: 1000, open: 600, lpt: 1000 }, { id: 'f2', name: 'E', price: 1000, cap: 0, open: 0, lpt: 1000 }];
    S.sup = [{ id: 's1', name: 'S' }];
    const v = (fuel, qty, st) => M.buy.v({ sup: 's1', fuel, qty, price: 3, paid: 'មិនទាន់', st });
    [v('f1', 400, 'ទទួលរួច'), v('f1', 401, 'ទទួលរួច'), v('f1', 900, 'បញ្ជាទិញ'), v('f2', 99999, 'ទទួលរួច')].map((x) => (x ? 'no' : 'ok')).join()`, ctx);
  assert.strictEqual(out, 'ok,no,ok,ok'); // 600+400 ត្រូវ; 401 លើស; បញ្ជាទិញមិនរាប់; ចំណុះ 0 មិនកំណត់
});

test('សាច់ប្រាក់វេន៖ ប្រាក់អតិថិជនសងសាច់ប្រាក់/ABA ត្រូវបូកចូលគួរបាន តាមសមាមាត្រកុងទ័រ', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const r = vm.runInContext(`
    S.meters = [{ date: '2026-01-15', shift: 'ព្រឹក', fuel: 'f1', pump: 1, o: 0, e: 10, cash: 0 }, { date: '2026-01-15', shift: 'រសៀល', fuel: 'f1', pump: 1, o: 10, e: 40, cash: 0 }];
    S.sales = [{ date: '2026-01-15', fuel: 'f1', l: 40, p: 1000, pay: 'cash' }];
    S.cpay = [{ date: '2026-01-15', cus: 'c1', amt: 4000, pay: 'cash' }, { date: '2026-01-15', cus: 'c1', amt: 800, pay: 'bank' }, { date: '2026-01-16', cus: 'c1', amt: 999, pay: 'cash' }, { date: '2026-01-15', cus: 'c1', amt: 50 }];
    const a = S.meters.map((m) => Math.round(cashDue(m)));
    S.meters.forEach((m) => (m.bank = 0));
    const b = S.meters.map((m) => Math.round(payDev(m, 'bank')));
    JSON.stringify({ a, b })`, ctx);
  // សាច់ប្រាក់៖ លក់ 40,000 + សងសាច់ប្រាក់ 4,050 (កំណត់ត្រាមិនមានវិធី = សាច់ប្រាក់) ចែក 10:30
  assert.deepStrictEqual(JSON.parse(r).a, [Math.round((44050 * 10) / 40), Math.round((44050 * 30) / 40)]);
  // ABA៖ សង 800 ចែក 10:30 → វេនព្រឹកគួរបាន 200 វេនរសៀល 600; បញ្ចូលពិត 0 → លម្អៀង −200 និង −600
  assert.deepStrictEqual(JSON.parse(r).b, [-200, -600]);
});

test('សាច់ប្រាក់វេន៖ អ្នកគ្មានសិទ្ធិអតិថិជន ប្រើ cin (សរុប) បានលទ្ធផលដូចគ្នា', () => {
  const ctx = vm.createContext({ setTimeout: () => 0, clearTimeout: () => {}, document: { querySelector: () => ({ style: {} }) } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core.js'), 'utf8'), ctx);
  const due = vm.runInContext(`
    S.meters = [{ date: '2026-01-15', shift: 'ព្រឹក', fuel: 'f1', pump: 1, o: 0, e: 10 }];
    S.sales = [{ date: '2026-01-15', fuel: 'f1', l: 10, p: 1000, pay: 'cash' }];
    S.cin = [{ date: '2026-01-15', pay: 'cash', amt: 2500 }];
    Math.round(cashDue(S.meters[0]))`, ctx);
  assert.strictEqual(due, 12500);
});
