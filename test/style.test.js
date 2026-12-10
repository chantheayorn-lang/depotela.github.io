'use strict';
// ពិនិត្យក្បួនសរសេរកូដដោយស្វ័យប្រវត្តិ (មើល CODING.md) — មិនត្រូវការ npm install
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const list = (dir, ext) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => path.join(dir, f));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const server = ['server.js', ...list('src', '.js'), ...list('test', '.js')];
const page = list(path.join('public', 'js'), '.js');
const text = [...server, ...page, ...list(path.join('public', 'css'), '.css'), 'public/index.html', 'schema.sql', 'package.json'];

// ប្រមូលបញ្ហាជា «ឯកសារ:បន្ទាត់» ដើម្បីងាយរក
const find = (files, re) => files.flatMap((f) => read(f).split('\n').flatMap((line, i) => (re.test(line) ? [`${f}:${i + 1}`] : [])));

test('JavaScript ទាំងអស់គ្មានកំហុសវាក្យសម្ព័ន្ធ', () => {
  for (const f of [...server, ...page]) assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), f);
});

test('ទម្រង់ឯកសារ៖ គ្មាន tab គ្មានចន្លោះចុងបន្ទាត់ ហើយបញ្ចប់ដោយបន្ទាត់ថ្មី', () => {
  assert.deepStrictEqual(find(text, /\t| +\r?$/), []);
  assert.deepStrictEqual(text.filter((f) => !read(f).endsWith('\n')), []);
});

test("កូដ server និងតេស្តប្រើ 'use strict'", () => {
  assert.deepStrictEqual(server.filter((f) => !read(f).startsWith("'use strict';")), []);
});

test('គ្មាន debugger ឬតេស្តដែលរត់តែមួយ (.only) ដែលភ្លេចលុប', () => {
  assert.deepStrictEqual(find([...server, ...page], /^\s*debugger\b|\b(test|it|describe)\.only\(/), []);
});

test('ទំព័រគ្មាន script ឬ onclick ក្នុង HTML (CSP រារាំង)', () => {
  assert.deepStrictEqual(find(['public/index.html'], /<script(?![^>]*\bsrc=)|\son[a-z]+=/i), []);
  assert.deepStrictEqual(find(page, /<[a-z][^>]*\son(click|change|input|submit|load|error)=/i), []);
});
