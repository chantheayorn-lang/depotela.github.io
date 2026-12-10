'use strict';
// ការកំណត់ និងតម្លៃថេរ
const path = require('node:path');

const ROOT = path.join(__dirname, '..'); // ថត depot-sqlite
const PORT = +process.env.PORT || 3000;
const NO_LOGIN = process.env.NO_LOGIN === '1'; // បិទ login: ចូលជាម្ចាស់ដោយស្វ័យប្រវត្តិ (ប្រើបានតែលើកុំព្យូទ័រនេះប៉ុណ្ណោះ)
const HOST = NO_LOGIN ? '127.0.0.1' : (process.env.HOST || '127.0.0.1'); // 0.0.0.0 = អនុញ្ញាតឧបករណ៍ផ្សេងក្នុង Wi-Fi
const TRUST_PROXY = ['1', 'cloudflare'].includes(process.env.TRUST_PROXY) ? process.env.TRUST_PROXY : ''; // នៅក្រោយ proxy/tunnel
// បិទ server ពេលបិទទំព័រ — មិនអនុវត្តពេលឲ្យឧបករណ៍ផ្សេងប្រើ (LAN ឬ tunnel)
const AUTO_EXIT = process.env.AUTO_EXIT === '1' && HOST === '127.0.0.1' && !TRUST_PROXY;
const AUTO_EXIT_MS = +process.env.AUTO_EXIT_MS || 1000;
const MIN_PASSWORD = 8;
const DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const BACKUPS = path.join(DIR, 'backups');

const OWN = 'ម្ចាស់';
const ROLES = ['ម្ចាស់', 'អ្នកគ្រប់គ្រង', 'បុគ្គលិកលក់', 'គណនេយ្យករ'];
const ALLP = ['dash', 'sales', 'meters', 'stock', 'buy', 'prices', 'cus', 'exp', 'fx', 'users', 'rep', 'bak', 'set', 'pw'];
const OWNER_ONLY = ['users', 'bak', 'set'];
// ឈ្មោះដេប៉ូលំនាំដើម (ម្ចាស់កែបាននៅទំព័រ «ការកំណត់»): name = ឈ្មោះ, sub = បន្ទាត់ទីពីរ
const DEFAULT_DEPOT = { name: 'ដេប៉ូតេលាចែទូច', sub: 'វាងក្រុង' };
const PERM = {
  'ម្ចាស់': ALLP,
  'អ្នកគ្រប់គ្រង': ALLP.filter(x => !OWNER_ONLY.includes(x)),
  'បុគ្គលិកលក់': ['dash', 'sales', 'meters', 'stock', 'pw'],
  'គណនេយ្យករ': ['dash', 'buy', 'prices', 'cus', 'exp', 'rep', 'fx', 'pw'],
};
// [id, ឈ្មោះ, តម្លៃលក់, តម្លៃដើម/លីត្រ, ចំណុះធុង, លីត្រក្នុង ១ តោន (ប្រហែល — ត្រូវកែតាមបង្កាន់ដៃអ្នកផ្គត់ផ្គង់)]
const DEFAULT_FUELS = [
  ['f1', 'ម៉ាស៊ូត', 4200, 3900, 20000, 1190], ['f2', 'សាំងធម្មតា', 4400, 4100, 20000, 1390],
  ['f3', 'សាំងស៊ុបពែរ', 4800, 4450, 10000, 1390], ['f4', 'ហ្គាស', 0, 0, 5000, 1820],
];
const LPT_BY_NAME = Object.fromEntries(DEFAULT_FUELS.map(f => [f[1], f[5]]));
const IDLE_MS = 30 * 60 * 1000;

module.exports = { AUTO_EXIT, AUTO_EXIT_MS, TRUST_PROXY, MIN_PASSWORD, ROOT, PORT, NO_LOGIN, HOST, DIR, BACKUPS, OWN, ROLES, ALLP, OWNER_ONLY, PERM, DEFAULT_FUELS, LPT_BY_NAME, IDLE_MS, DEFAULT_DEPOT };
