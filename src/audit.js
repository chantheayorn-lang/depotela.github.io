'use strict';
// ប្រវត្តិការបន្ថែម កែ និងលុបទិន្នន័យ — server សរសេរពីទិន្នន័យក្នុង Database ផ្ទាល់ (មិនពឹងលើអ្វីដែល browser ផ្ញើមក)
const { T, stmts } = require('./tables');
const { logAct } = require('./activity');

const TABLE = { fuels: 'ប្រេង', sup: 'អ្នកផ្គត់ផ្គង់', cus: 'អតិថិជន', sales: 'ការលក់', meters: 'កុងទ័រ/វេន', adj: 'កែស្តុក', buy: 'ការទិញ', spay: 'បង់ប្រាក់អ្នកផ្គត់ផ្គង់', cpay: 'ទទួលប្រាក់ពីអតិថិជន', exp: 'ចំណាយ/ចំណូល' };
const FIELD = {
  name: 'ឈ្មោះ', price: 'តម្លៃលក់', cost: 'តម្លៃដើម', cap: 'ចំណុះធុង', open: 'ស្តុកដើម', lpt: 'លីត្រ/តោន', tel: 'ទូរស័ព្ទ', kind: 'ប្រភេទ', st: 'ប្រភេទលក់', addr: 'អាសយដ្ឋាន', od: 'បំណុលចាស់',
  date: 'ថ្ងៃ', type: 'ប្រភេទ', fuel: 'ប្រេង', pump: 'ម៉ាស៊ីន', l: 'លីត្រ', p: 'តម្លៃ/L', pay: 'បង់ប្រាក់', cus: 'អតិថិជន', inv: 'វិក្កយបត្រ', plate: 'ស្លាកលេខរថយន្ត', plates: 'ស្លាកលេខរថយន្ត (បញ្ជី)', shift: 'វេន', o: 'កុងទ័រដើម', e: 'កុងទ័រចុង', cash: 'សាច់ប្រាក់',
  note: 'ចំណាំ', bank: 'ABA ពិត', debt: 'ជំពាក់ក្នុងវេន', time: 'ម៉ោងបិទ', sup: 'អ្នកផ្គត់ផ្គង់', paid: 'បានបង់', t: 'តោន', tp: 'តម្លៃ/តោន', fx: 'អត្រា', st: 'ស្ថានភាព', amt: 'ទឹកប្រាក់', ft: 'ប្រភេទប្រេង', cat: 'ចំណាត់ថ្នាក់',
};
const REF = { fuel: 'fuels', cus: 'cus', sup: 'sup' }; // វាលដែលរក្សា id → បង្ហាញជាឈ្មោះ

function show(field, v) {
  if (v === null || v === '') return '—';
  if (REF[field]) return stmts[REF[field]].get.get(v)?.name ?? v;
  return typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
}

// old / row = ជួរក្នុង Database មុន និងក្រោយ (null = មិនមាន)
function audit(username, key, old, row) {
  const fields = Object.entries(T[key].c);
  const one = row || old;
  if (!one) return; // លុប id ដែលគ្មាន
  let verb, parts;
  if (old && row) {
    verb = 'កែ';
    parts = fields.filter(([, [col]]) => old[col] !== row[col]).map(([f, [col]]) => `${FIELD[f]} ${show(f, old[col])} → ${show(f, row[col])}`);
    if (!parts.length) return; // គ្មានអ្វីប្រែ
  } else {
    verb = row ? 'បន្ថែម' : 'លុប';
    parts = fields.filter(([, [col]]) => one[col] !== null && one[col] !== '' && one[col] !== 0).map(([f, [col]]) => `${FIELD[f]} ${show(f, one[col])}`);
  }
  logAct(username, `${verb} ${TABLE[key]} [${one.id}]៖ ${parts.join(' · ')}`);
}

module.exports = { audit };
