'use strict';
// ប៊ូតុងទាញយក Excel / PDF៖ បុគ្គលិកលក់មិនមាន
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// រាប់ចំនួនដងដែល XT.bar() ស្វែងរកតារាង ដើម្បីដាក់ប៊ូតុង
function lookups(role) {
  let n = 0;
  const ctx = vm.createContext({ document: { querySelectorAll: () => (n++, []) } });
  for (const f of ['core.js', 'export.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', f), 'utf8'), ctx);
  }
  vm.runInContext(`ME = { role: '${role}' }; XT.bar()`, ctx);
  return n;
}

test('បុគ្គលិកលក់ គ្មានប៊ូតុងទាញយក; តួនាទីផ្សេងនៅមាន', () => {
  assert.strictEqual(lookups('បុគ្គលិកលក់'), 0);
  for (const role of ['ម្ចាស់', 'អ្នកគ្រប់គ្រង', 'គណនេយ្យករ']) assert.ok(lookups(role) > 0, role);
});
