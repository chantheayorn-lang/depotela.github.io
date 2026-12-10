'use strict';
// ឧបករណ៍ទូទៅ
const crypto = require('node:crypto');

const E = (status, message) => Object.assign(new Error(message), { status });
const uid = () => crypto.randomBytes(5).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const now = () => new Date().toISOString();
// ថ្ងៃតាមម៉ោងកុំព្យូទ័រ (មិនមែន UTC)
function localDate() {
  const d = new Date(), two = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
const ID_RE =/^[A-Za-z0-9_-]{1,40}$/;
const USER_RE = /^[\p{L}\p{M}\p{N}._@-]{2,40}$/u;
function sqlErr(e) {
  if (e.status) return e;
  const m = String(e.message || '');
  if (m.includes('FOREIGN KEY')) return E(409, 'មិនអាចរក្សាទុក/លុប ព្រោះមានកំណត់ត្រាផ្សេងភ្ជាប់នឹងវា (ឧ. អតិថិជន ឬអ្នកផ្គត់ផ្គង់ដែលមានប្រវត្តិ)');
  if (m.includes('CHECK')) return E(400, 'តម្លៃមិនត្រឹមត្រូវ (ពិនិត្យលេខ និងវិធីបង់ប្រាក់)');
  if (m.includes('UNIQUE')) return E(409, 'ទិន្នន័យស្ទួន (ឈ្មោះដដែលមានរួចហើយ)');
  return e;
}

module.exports = { E, uid, sha, now, localDate, ID_RE, USER_RE, sqlErr };
