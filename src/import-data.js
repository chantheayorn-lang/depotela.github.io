'use strict';
// នាំចូលទិន្នន័យ (ពីប្រព័ន្ធចាស់ក្នុង browser ឬការ export)
const { OWN, ROLES, ALLP, LPT_BY_NAME } = require('./config');
const { E, now, ID_RE, USER_RE } = require('./util');
const { db, tx } = require('./db');
const { T, ORDER, rowIn, stmts } = require('./tables');
const { seedFuels } = require('./store');
const { safetyCopy } = require('./backup');

function importData(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.fuels) || !Array.isArray(o.sales)) throw E(400, 'អត្ថបទមិនមែនជាទិន្នន័យបម្រុងទុកពីប្រព័ន្ធនេះទេ');
  safetyCopy(); // បើបម្រុងទុកមិនបាន មិនត្រូវលុបអ្វីទេ
  const counts = {}; let skipped = 0;
  return tx(() => {
    for (const k of [...ORDER].reverse()) db.exec(`DELETE FROM ${T[k].t}`);
    // សម្អាតអតិថិជន/អ្នកផ្គត់ផ្គង់ដែលបាត់ (ប្រព័ន្ធចាស់អនុញ្ញាតឲ្យលុប) ដោយបង្កើតជាកន្លែងទុកឈ្មោះ
    const have = k => new Set((o[k] || []).map(x => x && x.id));
    const cus = have('cus'), sup = have('sup');
    const extraC = new Set(), extraS = new Set();
    for (const s of o.sales || []) if (s && s.cus && !cus.has(s.cus)) extraC.add(s.cus);
    for (const p of o.cpay || []) if (p && p.cus && !cus.has(p.cus)) extraC.add(p.cus);
    for (const b of o.buy || []) if (b && b.sup && !sup.has(b.sup)) extraS.add(b.sup);
    for (const p of o.spay || []) if (p && p.sup && !sup.has(p.sup)) extraS.add(p.sup);
    const src = { ...o };
    src.cus = [...(o.cus || []), ...[...extraC].filter(i => ID_RE.test(i)).map(id => ({ id, name: '(អតិថិជនដែលបានលុប)', tel: '', od: 0 }))];
    src.sup = [...(o.sup || []), ...[...extraS].filter(i => ID_RE.test(i)).map(id => ({ id, name: '(អ្នកផ្គត់ផ្គង់ដែលបានលុប)', tel: '' }))];
    for (const k of ORDER) {
      let n = 0;
      for (const r of Array.isArray(src[k]) ? src[k] : []) {
        try {
          const row = { ...r };
          if (k === 'cus') row.od = row.od ?? 0;
          if (k === 'fuels') row.lpt = row.lpt ?? LPT_BY_NAME[row.name] ?? 1000;
          if (k === 'buy') row.paid = row.paid ?? 0;
          if (k === 'meters') { row.cash = row.cash ?? 0; row.p = row.p ?? 0; }
          stmts[k].up.run(...rowIn(T[k], row)); n++;
        } catch (_) { skipped++; }
      }
      counts[k] = n;
    }
    seedFuels();
    // ប្រព័ន្ធចាស់មួយចំនួនមិនទាន់មាន «ហ្គាស» — បន្ថែមបើគ្មាន
    if (!db.prepare("SELECT 1 FROM fuels WHERE id='f4' OR name='ហ្គាស'").get()) db.prepare("INSERT INTO fuels(id,name,price,cost,capacity,opening_stock,lpt) VALUES('f4','ហ្គាស',0,0,5000,0,1820)").run();
    // គណនីពីប្រព័ន្ធចាស់ (hash SHA-256 ចាស់ — ចូលបានដោយពាក្យសម្ងាត់ដដែល រួចប្តូរទៅ scrypt ស្វ័យប្រវត្តិ)
    const olds = (Array.isArray(o.users) ? o.users : []).filter(u => u && u.ph && u.salt && u.user && ID_RE.test(String(u.id)) && USER_RE.test(String(u.user)) && ROLES.includes(u.role));
    let relogin = false;
    if (olds.some(u => u.role === OWN && u.on === 'សកម្ម')) {
      db.exec('DELETE FROM users'); // sessions ត្រូវលុបតាម CASCADE
      const st = db.prepare('INSERT OR IGNORE INTO users(id,name,username,role,active,pages,algo,salt,hash,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
      for (const u of olds) st.run(String(u.id), String(u.name || u.user).slice(0, 100), String(u.user), u.role, u.on === 'សកម្ម' ? 1 : 0, Array.isArray(u.pg) ? JSON.stringify(u.pg.filter(p => ALLP.includes(p))) : null, 'sha256', String(u.salt), String(u.ph), now());
      relogin = true; counts.users = olds.length;
    }
    return { counts, skipped, relogin };
  });
}

module.exports = { importData };
