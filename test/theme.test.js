'use strict';
// រូបរាងថ្ងៃ/យប់ (public/js/theme.js)៖ ជម្រើស auto / light / dark / time ដាក់ data-theme លើ <html>
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const load = (stored, hour) => {
  const attrs = {};
  const store = { 'depot-theme': stored };
  const RealDate = Date;
  const ctx = vm.createContext({
    document: { documentElement: { setAttribute: (k, v) => (attrs[k] = v), removeAttribute: (k) => delete attrs[k] } },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) },
    matchMedia: () => ({ matches: false }),
    setInterval: () => 0, // មិនបើក timer ក្នុងតេស្ត
    Date: class extends RealDate { getHours() { return hour; } },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'theme.js'), 'utf8'), ctx);
  return { attrs, store, run: (code) => vm.runInContext(code, ctx) };
};

test('លំនាំដើម auto = មិនដាក់ data-theme (តាមឧបករណ៍)', () => {
  const t = load(null, 12);
  assert.equal(t.attrs['data-theme'], undefined);
  assert.equal(t.run('THEME'), 'auto');
});

test('ថ្ងៃ / យប់ ដាក់ data-theme ហើយរក្សាទុកក្នុង localStorage', () => {
  const t = load(null, 12);
  t.run("setTheme('dark')");
  assert.equal(t.attrs['data-theme'], 'dark');
  assert.equal(t.store['depot-theme'], 'dark');
  t.run("setTheme('light')");
  assert.equal(t.attrs['data-theme'], 'light');
  t.run("setTheme('auto')");
  assert.equal(t.attrs['data-theme'], undefined);
});

test('ស្វ័យប្រវត្តិតាមម៉ោង៖ យប់ពី ១៨:០០ ដល់ ០៦:០០', () => {
  for (const [h, want] of [[5, 'dark'], [6, 'light'], [12, 'light'], [17, 'light'], [18, 'dark'], [23, 'dark'], [0, 'dark']]) {
    assert.equal(load('time', h).attrs['data-theme'], want, 'ម៉ោង ' + h);
  }
});

test('តម្លៃមិនស្គាល់ក្នុង setTheme ត្រូវប្រែជា auto', () => {
  const t = load('dark', 12);
  assert.equal(t.attrs['data-theme'], 'dark'); // ផ្ទុកពីជម្រើសដែលបានរក្សាទុក
  t.run("setTheme('neon')");
  assert.equal(t.run('THEME'), 'auto');
  assert.equal(t.attrs['data-theme'], undefined);
});
