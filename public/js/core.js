const KEY = 'depot_telachetuch_v1',
  $ = (s) => document.querySelector(s),
  uid = () => Math.random().toString(36).slice(2, 9);
const ds = (d) =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
  td = () => ds(new Date());
const DLD = () => {
    const iso = (d) => /^\d{4}-\d\d-\d\d$/.test(d || ''),
      mk = (id, set) =>
        '<datalist id=' +
        id +
        '>' +
        [...set]
          .sort()
          .reverse()
          .map((d) => '<option value="' + dm(d) + '">')
          .join('') +
        '</datalist>',
      n = new Date(),
      rec = new Set();
    for (let i = 0; i < 30; i++) {
      const x = new Date(n);
      x.setDate(n.getDate() - i);
      rec.add(ds(x));
    }
    const all = new Set(rec),
      sp = new Set(),
      cs = new Set(),
      dd = new Set();
    for (const c of Object.keys(S))
      for (const r of Array.isArray(S[c]) ? S[c] : [])
        if (r && iso(r.date)) {
          all.add(r.date);
          dd.add(r.date);
          if (c == 'spay') sp.add(r.date);
          if (c == 'sales' && r.pay == 'debt') cs.add(r.date);
        }
    return mk('dl_dates', all) + mk('dl_spay', sp) + mk('dl_cus', cs) + mk('dl_data', dd);
  },
  dm = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s || ''),
  md = (s) => {
    if (/^\d{4}-\d\d-\d\d$/.test(String(s || '').trim())) return String(s).trim();
    const m = String(s || '')
      .trim()
      .match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (!m) return '';
    const d = +m[1],
      o = +m[2],
      y = +m[3],
      t = new Date(y, o - 1, d);
    if (t.getFullYear() != y || t.getMonth() != o - 1 || t.getDate() != d) return '';
    return y + '-' + String(o).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  },
  num = (v) => +v || 0,
  fmt = (v) => Math.round(num(v)).toLocaleString('en-US'),
  PN = (s) => {
    s = String(s)
      .trim()
      .replace(/[០-៩]/g, (d) => '០១២៣៤៥៦៧៨៩'.indexOf(d))
      .replace(/\s/g, '');
    if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, '');
    else if (s.includes(',')) s = /^-?\d+,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
  },
  lastBuy = (f) => {
    const b = S.buy.filter((x) => x.fuel == f.id && x.st == 'ទទួលរួច');
    return b.length ? b.reduce((a, x) => (x.date >= a.date ? x : a)) : null;
  },
  byDay = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0),
  // ថ្លៃដើម ៛/L នៃការទិញនីមួយៗ (id → ៛)៖ ផ្នែកសងហើយប្រើអត្រាពេលសង ផ្នែកនៅជំពាក់ប្រើអត្រាបច្ចុប្បន្ន
  // ការសងកាត់ការទិញចាស់ជាងគេមុន ក្នុងអ្នកផ្គត់ផ្គង់ និងប្រភេទ (ប្រេងរាវ / ហ្គាស) ដូចគ្នា
  buyCost = () => {
    const gas = new Set(S.fuels.filter((f) => f.name == 'ហ្គាស').map((f) => f.id)),
      queue = new Map(), // អ្នកផ្គត់ផ្គង់|ប្រភេទ → ការសងដែលមិនទាន់កាត់អស់
      cost = new Map();
    for (const q of [...S.spay].sort(byDay)) {
      const key = q.sup + '|' + (q.ft == 'ហ្គាស');
      if (!queue.has(key)) queue.set(key, []);
      queue.get(key).push({ usd: usd(q.amt, q), fx: num(q.fx) || FX() });
    }
    for (const b of S.buy.filter((x) => x.st == 'ទទួលរួច').sort(byDay)) {
      const total = usd(b.l * b.p, b),
        atBuy = Math.min(total, usd(b.paid, b)),
        pays = queue.get(b.sup + '|' + gas.has(b.fuel)) || [];
      let riel = atBuy * (num(b.fx) || FX()),
        owed = total - atBuy;
      while (owed > 1e-9 && pays.length) {
        const k = Math.min(owed, pays[0].usd);
        riel += k * pays[0].fx;
        owed -= k;
        pays[0].usd -= k;
        if (pays[0].usd <= 1e-9) pays.shift();
      }
      riel += owed * FX();
      cost.set(b.id, num(b.l) > 0 ? riel / num(b.l) : num(b.p));
    }
    return cost;
  },
  // ថ្លៃដើមតាម «ចូលមុន ចេញមុន» (FIFO) តាមលំដាប់ថ្ងៃ ដោយប្រើថ្លៃដើមពី buyCost()
  // ការទិញថ្មីមិនប្តូរចំណេញចាស់ទេ ប៉ុន្តែអត្រាអាចប្តូរវា រហូតដល់សងការទិញនោះអស់
  // cogs = ថ្លៃដើមនៃការលក់នីមួយៗ (id → ៛); unit = ថ្លៃដើម/L នៃស្តុកដែលសល់
  fifo = (f) => {
    const mine = (list) => list.filter((x) => x.fuel == f.id),
      cost = buyCost(),
      buys = mine(S.buy)
        .filter((x) => x.st == 'ទទួលរួច')
        .sort(byDay)
        .map((x) => ({ ...x, p: cost.get(x.id) })),
      costAt = (date) => num((buys.filter((b) => b.date <= date).pop() || { p: f.cost }).p),
      stockIn = [
        ...buys.map((b) => ({ date: b.date, l: num(b.l), p: num(b.p) })),
        ...mine(S.adj)
          .filter((a) => a.l > 0)
          .map((a) => ({ date: a.date, l: num(a.l), p: costAt(a.date) })),
      ].sort(byDay),
      stockOut = [
        ...mine(S.sales).map((s) => ({ date: s.date, l: num(s.l), id: s.id })),
        ...mine(S.adj)
          .filter((a) => a.l < 0)
          .map((a) => ({ date: a.date, l: -a.l })),
      ].sort(byDay);
    if (num(f.open) > 0) stockIn.unshift({ date: '', l: num(f.open), p: num(f.cost) });
    const cogs = new Map();
    let i = 0,
      used = 0; // លីត្រដែលបានយកចេញពីកញ្ចប់ stockIn[i]
    for (const o of stockOut) {
      let need = o.l,
        val = 0;
      while (need > 1e-9 && i < stockIn.length) {
        const k = Math.min(need, stockIn[i].l - used);
        val += k * stockIn[i].p;
        need -= k;
        used += k;
        if (stockIn[i].l - used <= 1e-9) {
          i++;
          used = 0;
        }
      }
      if (need > 1e-9) val += need * costAt(o.date); // លក់លើសស្តុកដែលបានកត់
      if (o.id) cogs.set(o.id, val);
    }
    const rest = stockIn.slice(i).map((x, k) => ({ l: k ? x.l : x.l - used, p: x.p })),
      lit = sm(rest, (x) => x.l);
    return { cogs, unit: lit > 0 ? sm(rest, (x) => x.l * x.p) / lit : costAt('9999') };
  },
  cst = (f) => fifo(f).unit,
  fl = (v) => (Math.round(num(v) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }),
  R = (v) => fmt(v) + '៛',
  USD = (v) => '$' + (+v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }),
  sm = (a, f) => a.reduce((t, x) => t + f(x), 0);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const DEF = () => ({
  fuels: [],
  sales: [],
  meters: [],
  sup: [],
  buy: [],
  spay: [],
  cus: [],
  cpay: [],
  cin: [], // សរុបប្រាក់ទទួលពីអតិថិជន (សម្រាប់អ្នកមិនឃើញ cpay)
  exp: [],
  adj: [],
  users: [],
  logs: [],
});
let AJ = { m: '', f: '', q: '' }, // ស្វែងរកកែសម្រួលស្តុក (ខែ · ប្រេង · មូលហេតុ)
  EM = '',
  CP = '6m',
  SA = 0,
  SM = '',
  SFU = '',
  ST = '',
  SD = '',
  SCU = '',
  BF = { q: '', y: '', m: '', f: '' }, // ការទិញ៖ ពាក្យស្វែងរក ឆ្នាំ ខែ (m = '01'–'12') ប្រភេទប្រេង (id)
  // អានតម្លៃតម្រងពីទម្រង់ស្វែងរក (ប្រើទាំងប៊ូតុង និង Enter)
  bfRead = () => ({ q: $('#bfq').value, y: $('#bfy').value, m: $('#bfm').value, f: $('#bff').value }),
  METERWARN = '', // កុងទ័រដើមដែលបានព្រមានថាមិនត្រូវនឹងវេនមុនរួច
  SF = '',
  SR = { a: '', b: '' },
  CM = false,
  TBL = {},
  FORMS = {},
  CMF = () => FORMS.cus || '',
  MDL = () => {
    const c = EDIT && (EDIT.c == 'cus' || EDIT.c == 'sup') ? EDIT.c : CM;
    if (!c || !FORMS[c]) return '';
    const ed = EDIT && EDIT.c == c,
      t = { cus: ['កែព័ត៌មានអតិថិជន', 'បង្កើតអតិថិជនថ្មី'], sup: ['កែព័ត៌មានអ្នកផ្គត់ផ្គង់', 'បន្ថែមអ្នកផ្គត់ផ្គង់'] }[c];
    return `<div class=ovl id=cm><div class=dlg style="max-width:780px"><h3>${ed ? t[0] : t[1]}</h3>${FORMS[c]}${TBL[c] || ''}<p><button type=button class="b o" data-a=cmx>បោះបង់</button></p></div></div>`;
  },
  CF = { q: '', d: '', o: 0 },
  DH = '',
  DHM = '',
  DN = { m: '', d: '', f: '' },
  EDIT = null,
  S = DEF(),
  ME = null,
  NOLOGIN = false,
  SNAP = {},
  REVSEEN = 0,
  SETUP = false,
  BOOTERR = '',
  REG = false, // បង្ហាញទម្រង់បង្កើតគណនីថ្មី (ជំនួសទម្រង់ចូលប្រើ)
  LGMSG = '', // សារជោគជ័យលើទំព័រចូលប្រើ (ក្រោយស្នើបង្កើតគណនី)
  idle,
  chain = Promise.resolve();
// ឈ្មោះដេប៉ូ (ពី server; កែបាននៅទំព័រ «ការកំណត់»)
let DEPOT = { name: 'ដេប៉ូតេលាចែទូច', sub: 'វាងក្រុង', lang: 'km' };
const depotName = () => [DEPOT.name, DEPOT.sub].filter(Boolean).join(' ');
const setDepot = (d) => {
  if (d) DEPOT = d;
  document.title = depotName();
  if (d) setLang(d.lang); // ភាសាមកពី server (ម្ចាស់កំណត់ក្នុង «ការកំណត់») ដូចគ្នាសម្រាប់អ្នកប្រើទាំងអស់
};
const COLS = ['fuels', 'sup', 'cus', 'sales', 'meters', 'adj', 'buy', 'spay', 'cpay', 'exp'];
const api = async (m, u, b) => {
  let r;
  const raw = typeof Blob == 'function' && b instanceof Blob; // File (depot.db) ផ្ញើដូចដើម មិនប្រែជា JSON
  try {
    r = await fetch('/api/' + u, {
      method: m,
      headers: { 'Content-Type': raw ? 'application/octet-stream' : 'application/json', 'X-Depot': '1' },
      body: b === undefined || raw ? b : JSON.stringify(b),
    });
  } catch (e) {
    throw Error('ភ្ជាប់ server មិនបាន — សូមពិនិត្យថា server កំពុងដំណើរការ');
  }
  let j = {};
  try {
    j = await r.json();
  } catch (e) {}
  if (!r.ok) {
    const er = Error(j.error || 'កំហុស ' + r.status);
    er.status = r.status;
    throw er;
  }
  return j;
};
const snap = () => {
  SNAP = {};
  for (const c of COLS) SNAP[c] = new Map(S[c].map((x) => [x.id, JSON.stringify(x)]));
};
async function load() {
  const d = await api('GET', 'state');
  S = Object.assign(DEF(), d.state);
  ME = d.me;
  REVSEEN = d.rev;
  S.logs = showLogs(S.logs);
  if (d.state.depot) setDepot(d.state.depot);
  snap();
  fxMig();
}
const FX = () => (num(S.fx) > 0 ? num(S.fx) : 4000);
const fxMig = () => {
  // បំលែងតែការបង់ប្រាក់ចាស់ដែលគ្មានអត្រា (fx = 0)។ កំណត់ត្រាដែលមានអត្រារួចហើយ មិនត្រូវកែទេ
  let n = 0;
  S.spay.forEach((q) => {
    if (!num(q.fx)) {
      q.amt = Math.round((num(q.amt) * 4000) / 4100);
      q.fx = 4000;
      n++;
    }
  });
  if (n) save();
};
const cu = () => ME || { id: '', name: '', role: '', pg: [] };
// បុគ្គលិកលក់៖ គ្មានការស្វែងរក និងគ្មានការទាញយក Excel / PDF
const isSeller = () => cu().role == 'បុគ្គលិកលក់';
// ប្រវត្តិសកម្មភាពមកពី server តែប៉ុណ្ណោះ
const showLogs = (a) => (a || []).map((l) => ({ ...l, t: new Date(l.t).toLocaleString('en-GB') }));
// លទ្ធផល save() ៖ '' = server បានរក្សាទុករួច; ក្រៅពីនេះជាសារកំហុស
let LOST = 0; // ចំនួនដងដែលការផ្លាស់ប្តូរក្នុងទំព័រត្រូវបោះបង់ (រួមទាំងអ្វីដែលកំពុងរង់ចាំផ្ញើ)
const save = () => {
  const seen = LOST;
  chain = chain.then(doSync).catch((e) => e.message || 'កំហុស');
  return chain.then((err) => err || (LOST != seen ? 'ការរក្សាទុកមុននេះបរាជ័យ សូមបញ្ចូលម្តងទៀត' : ''));
};
// ត្រឡប់ទៅទិន្នន័យចុងក្រោយដែល server មាន
const revert = () => {
  for (const c of COLS) S[c] = [...SNAP[c].values()].map((x) => JSON.parse(x));
};
async function doSync() {
  const ops = {};
  for (const c of COLS) {
    const cur = new Map(S[c].map((x) => [x.id, x])),
      up = [],
      del = [];
    for (const [id, x] of cur) if (SNAP[c].get(id) !== JSON.stringify(x)) up.push(x);
    for (const id of SNAP[c].keys()) if (!cur.has(id)) del.push(id);
    if (up.length || del.length) ops[c] = { up, del };
  }
  if (!Object.keys(ops).length) return '';
  try {
    const r = await api('POST', 'sync', { ops });
    if (REVSEEN === r.prev) REVSEEN = r.rev;
    if (r.logs) S.logs = showLogs(r.logs);
    for (const c in ops) {
      for (const x of ops[c].up) SNAP[c].set(x.id, JSON.stringify(x));
      for (const id of ops[c].del) SNAP[c].delete(id);
    }
    return '';
  } catch (e) {
    LOST++;
    toast(e.message);
    if (e.status == 401) {
      ME = null;
      S = DEF();
      render();
      return e.message;
    }
    try {
      await load();
    } catch (_) {
      revert(); // ភ្ជាប់ server មិនបាន៖ កុំបង្ហាញអ្វីដែលមិនទាន់បានរក្សាទុក
    }
    render();
    return e.message;
  }
}
const armed = (t, txt) => {
  if (t.dataset.arm) {
    delete t.dataset.arm;
    return true;
  }
  t.dataset.arm = 1;
  const o = t.textContent;
  t.textContent = txt;
  setTimeout(() => {
    delete t.dataset.arm;
    t.textContent = o;
    t.classList.remove('arm');
  }, 4000);
  return false;
};
const userOp = (p) =>
  p
    .then(() => load())
    .then(render)
    .catch((e) => {
      toast(e.message);
      load()
        .then(render)
        .catch(() => {});
    });
const toast = (m) => {
  const e = $('#toast');
  e.textContent = m;
  e.style.opacity = 1;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (e.style.opacity = 0), 4500);
};
const nm = (c, i) => (S[c].find((x) => x.id == i) || { name: '-' }).name,
  fu = (i) => S.fuels.find((f) => f.id == i) || { name: '-', price: 0, cost: 0 };
// ម៉ាស៊ីនបូម៖ ១-៣ ប្រេងរាវ, ៤ ហ្គាស (ច្បាប់ចាស់), ៥-៨ បម្រុងសម្រាប់ម៉ាស៊ីនបន្ថែម។ ចង់បន្ថែមទៀត កែតែចំនួននេះ
const PUMPS = [1, 2, 3, 4, 5, 6, 7, 8],
  pumpName = (i) => (i == 4 ? 'ម៉ាស៊ីនហ្គាស' : 'ម៉ាស៊ីន' + String(i).replace(/d/g, (d) => '០១២៣៤៥៦៧៨៩'[d]));
// ស្លាកលេខរថយន្តរបស់អតិថិជន (រក្សាជាអត្ថបទ បំបែកដោយក្បៀស ឬបន្ទាត់ថ្មី)
const platesOf = (id) =>
  String((S.cus.find((c) => c.id == id) || {}).plates || '')
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
const EXP_CATS = ['ប្រាក់ខែ', 'ថ្លៃអគ្គិសនី', 'ថ្លៃទឹក', 'ថ្លៃថែទាំ', 'ថ្លៃជួល', 'បង់ពន្ធ', 'ផ្សេងៗ'],
  expCats = () => [...new Set([...EXP_CATS, ...S.exp.map((e) => e.cat).filter(Boolean)])];
const PM = [
  ['cash', 'សាច់ប្រាក់'],
  ['bank', 'ធនាគារ / ABA'],
  ['debt', 'ជំពាក់'],
];
const stk = (f) =>
  num(f.open) +
  sm(
    S.buy.filter((b) => b.fuel == f.id && b.st == 'ទទួលរួច'),
    (b) => b.l,
  ) -
  sm(
    S.sales.filter((x) => x.fuel == f.id),
    (x) => x.l,
  ) +
  sm(
    S.adj.filter((a) => a.fuel == f.id),
    (a) => a.l,
  );
const cbal = (c) =>
  num(c.od) +
  sm(
    S.sales.filter((s) => s.cus == c.id && s.pay == 'debt'),
    (s) => s.l * s.p,
  ) -
  sm(
    S.cpay.filter((p) => p.cus == c.id),
    (p) => p.amt,
  );
// ព្រមានមុនលុបការលក់ជំពាក់ (ទោះថ្មី ឬមានការទូទាត់ខ្លះ)៖ បង្ហាញទឹកប្រាក់ដែលអតិថិជននៅមិនទាន់ទូទាត់រួច។ ការទូទាត់មិនភ្ជាប់នឹងការលក់ ដូច្នេះបើលុបការលក់ ការទូទាត់នៅដដែល
const delWarn = (c, id) => {
  const s = c == 'sales' ? S.sales.find((x) => x.id == id) : null,
    cu_ = s && s.pay == 'debt' && s.cus ? S.cus.find((x) => x.id == s.cus) : null;
  if (!cu_) return '';
  // បុគ្គលិកលក់មិនឃើញការទូទាត់របស់អតិថិជន ដូច្នេះមិនអាចដឹងបំណុលពិត៖ បង្ហាញចំនួននៃការលក់នេះ ជំនួស
  if (isSeller()) return ` ⚠ ការលក់ជំពាក់របស់ «${esc(cu_.name)}» <b class=neg>${R(s.l * s.p)}</b> នឹងត្រូវលុប។`;
  const before = cbal(cu_);
  if (Math.round(before) <= 0) return ''; // អតិថិជនបង់គ្រប់ហើយ គ្មានអ្វីត្រូវព្រមាន
  return ` ⚠ «${esc(cu_.name)}» មិនទាន់ទូទាត់រួច <b class=neg>${R(before)}</b>។`; // HTML (បង្ហាញជាក្រហម ដិត)
};
// បំណុលនៅសល់នៃការលក់ជំពាក់នីមួយៗ (id → ៛)។ ការសងកត់ជាចំនួនរួមរបស់អតិថិជន មិនភ្ជាប់ទៅការលក់ណាទេ
// ដូច្នេះសន្មតថាសងបំណុលចាស់មុន (បំណុលចាស់ បន្ទាប់មកការលក់តាមថ្ងៃ) — ជាការបង្ហាញ មិនប្រែទិន្នន័យ
let DEBT_LEFT = null; // ទុកក្នុងចងចាំ ព្រោះគណនាម្តងសម្រាប់គ្រប់ជួរ (ជៀសវាង O(n²)); render() កំណត់ឡើងវិញ
const debtLeft = () => {
  const key = [S.sales, S.cpay, S.cus, S.sales.length, S.cpay.length, S.cus.length];
  if (DEBT_LEFT && DEBT_LEFT.key.every((k, i) => k === key[i])) return DEBT_LEFT.map;
  const paid = new Map(),
    map = new Map();
  for (const p of S.cpay) paid.set(p.cus, (paid.get(p.cus) || 0) + num(p.amt));
  const od = new Map(S.cus.map((c) => [c.id, num(c.od)]));
  const debts = S.sales.map((s, i) => ({ s, i })).filter(({ s }) => s.pay == 'debt');
  debts.sort((a, b) => (a.s.date < b.s.date ? -1 : a.s.date > b.s.date ? 1 : a.i - b.i)); // ចាស់មុន
  const pool = new Map(); // ប្រាក់សងដែលនៅសល់ក្រោយសងបំណុលចាស់ (មិនឲ្យអវិជ្ជមាន)
  for (const { s } of debts) {
    if (!pool.has(s.cus)) pool.set(s.cus, Math.max(0, (paid.get(s.cus) || 0) - (od.get(s.cus) || 0)));
    const amt = s.l * s.p,
      use = Math.min(pool.get(s.cus), amt);
    pool.set(s.cus, pool.get(s.cus) - use);
    map.set(s.id, amt - use);
  }
  DEBT_LEFT = { key, map };
  return map;
};
// ទឹកប្រាក់លក់តាមវិធីបង់ (cash / bank / debt) ពីការបិទវេននីមួយៗ៖ យកតែការលក់ប្រេង និងថ្ងៃដដែល។ ផ្គូផ្គងតាមប្រេង មិនមែនតាមម៉ាស៊ីនទេ ព្រោះម៉ាស៊ីននៅទម្រង់លក់ងាយភ្លេចជ្រើស (លំនាំដើម = ម៉ាស៊ីន ១)
// (ការលក់ជំពាក់ ABA ឬតម្លៃបញ្ចុះ មិនមែនជាសាច់ប្រាក់ ដូច្នេះមិនរាប់ជាខ្វះទេ)។
// ការលក់មិនកត់វេន ដូច្នេះចែកតាមលីត្រ៖ ទឹកប្រាក់ = ការលក់វិធីបង់នោះ × (លីត្រកុងទ័រវេននេះ ÷ លីត្រការលក់សរុបនៃប្រេងនោះក្នុងថ្ងៃ)
// បើកត់ការលក់ច្រើនជាងកុងទ័រ (ឧ. កុងទ័រ 50 L តែការលក់ 579 L) ចំនួនត្រូវបន្ថយតាមកុងទ័រ មិនឲ្យបូកការលក់ទាំងអស់
// ដាក់លើវេនតែមួយ (ភាពខុសគ្នាលីត្រ ប្រព័ន្ធរាយការណ៍ដោយឡែកក្នុង «កុងទ័រខុសពីកំណត់ត្រាលក់»)
const shiftPay = (x, pay) => {
  const day = S.sales.filter((s) => s.date == x.date && s.fuel == x.fuel),
    liters = sm(day, (s) => s.l),
    paid = sm(
      day.filter((s) => s.pay == pay),
      (s) => s.l * s.p,
    );
  return liters > 0 ? (paid * (x.e - x.o)) / liters : null; // null = មិនទាន់កត់ការលក់ប្រេងនេះក្នុងថ្ងៃនោះ មិនអាចដឹងសាច់ប្រាក់គួរបាន
};
// ការបិទវេនគណនាតាមវេន (ថ្ងៃ + វេន) មិនមែនតាមម៉ាស៊ីនទេ ព្រោះបុគ្គលិកម្នាក់អាចកាន់ច្រើនម៉ាស៊ីន
// ហើយមានលុយគំនរតែមួយ៖ បូកសាច់ប្រាក់ពិត និងគួរបាននៃគ្រប់ម៉ាស៊ីនក្នុងវេនតែមួយ រួចប្រៀបធៀបជាសរុប
const shiftGroup = (x) => S.meters.filter((m) => m.date == x.date && m.shift == x.shift),
  blank = (v) => v === '' || v == null,
  // ផលបូកនៃតម្លៃដែលដឹង (null = មិនដឹងទាំងអស់)
  known = (list) => {
    const v = list.filter((n) => n != null);
    return v.length ? sm(v, (n) => n) : null;
  };
// ប្រាក់ដែលអតិថិជនសងក្នុងថ្ងៃនោះ (សាច់ប្រាក់ ឬ ABA) ក៏ជាប់ក្នុងលុយគំនរវេនដែរ។ ការសងមិនកត់វេន ដូច្នេះចែកតាមលីត្រកុងទ័រ
// ក្នុងចំណោមម៉ាស៊ីនទាំងអស់នៃថ្ងៃនោះ ដែលមានការលក់ (សរុបថ្ងៃនៅត្រូវ ទោះប្រាក់ត្រូវបានទទួលក្នុងវេនផ្សេង)
const custShare = (x, pay) => {
  const tot = sm(
    S.cpay.concat(S.cin).filter((p) => p.date == x.date && (p.pay || 'cash') == pay),
    (p) => num(p.amt),
  );
  if (!tot) return 0;
  const l = sm(
    S.meters.filter((m) => m.date == x.date && shiftPay(m, 'cash') != null),
    (m) => m.e - m.o,
  );
  return l > 0 ? (tot * (x.e - x.o)) / l : 0;
};
// សាច់ប្រាក់ / ABA គួរបាន = ការលក់តាមវិធីនោះ + ប្រាក់អតិថិជនសងតាមវិធីនោះ; ជំពាក់ = ការលក់ជំពាក់តែប៉ុណ្ណោះ
const payDue = (m, pay) => {
  const b = shiftPay(m, pay);
  return b == null ? null : b + (pay == 'debt' ? 0 : custShare(m, pay));
};
const cashDue = (x) => payDue(x, 'cash'),
  Rn = (v) => (v == null ? '—' : R(v)), // ទឹកប្រាក់ ឬ — បើមិនដឹង
  // លម្អៀងសាច់ប្រាក់របស់វេន (ពិត − គួរបាន) ; null = មិនទាន់កត់ការលក់
  shiftDev = (x) => {
    const due = known(shiftGroup(x).map(cashDue));
    return due == null ? null : sm(shiftGroup(x), (m) => m.cash) - due;
  },
  // លម្អៀង ABA / ជំពាក់របស់វេន (ពិតដែលបានបញ្ចូល − គណនាពីការលក់)៖ null បើមិនបានបញ្ចូល ឬមិនទាន់កត់ការលក់
  payDev = (x, pay) => {
    const due = known(shiftGroup(x).map((m) => payDue(m, pay))),
      got = known(shiftGroup(x).map((m) => (blank(m[pay]) ? null : m[pay])));
    return due == null || got == null ? null : got - due;
  },
  // ក្រឡាលម្អៀង៖ វេនមានច្រើនម៉ាស៊ីនបង្ហាញសរុបតែជួរដំបូង (ជួរបន្ទាប់ 〃)
  grpCell = (x, v) => {
    if (v == null) return '—';
    const g = shiftGroup(x);
    if (g.length < 2) return cl(v);
    return g[0].id == x.id ? { h: cl(v).h + ' <small class=mu>(សរុបវេន)</small>' } : '〃';
  },
  devCell = (x, pay) => grpCell(x, payDev(x, pay));
// លុយអ្នកផ្គត់ផ្គង់គិតជា $ តាមអត្រារបស់កំណត់ត្រានីមួយៗ (ប្តូរអត្រាថ្មី មិនប៉ះប្រវត្តិចាស់)
const usd = (riel, r) => num(riel) / (num(r.fx) || FX()),
  cents = (v) => Math.round(v * 100) / 100 || 0;
const sbuy = (s) =>
  sm(
    S.buy.filter((b) => b.sup == s.id && b.st == 'ទទួលរួច'),
    (b) => usd(b.l * b.p, b),
  );
const sdebt = (s) =>
  cents(
    num(s.od) +
      sbuy(s) -
      sm(
        S.buy.filter((b) => b.sup == s.id),
        (b) => usd(b.paid, b),
      ) -
      sm(
        S.spay.filter((p) => p.sup == s.id),
        (p) => usd(p.amt, p),
      ),
  );
const pl = (p) => {
  const s = S.sales.filter((x) => x.date.startsWith(p)),
    e = S.exp.filter((x) => x.date.startsWith(p)),
    rev = sm(s, (x) => x.l * x.p),
    costs = new Map(S.fuels.map((f) => [f.id, fifo(f).cogs])),
    cogs = sm(s, (x) => costs.get(x.fuel)?.get(x.id) || 0),
    oi = sm(
      e.filter((x) => x.type == 'ចំណូល'),
      (x) => x.amt,
    ),
    ex = sm(
      e.filter((x) => x.type == 'ចំណាយ'),
      (x) => x.amt,
    );
  return { s, rev, l: sm(s, (x) => x.l), cogs, gp: rev - cogs, oi, ex, net: rev - cogs + oi - ex };
};
const cl = (v) => ({ h: `<span class="${v < 0 ? 'neg' : 'pos'}">${R(v)}</span>` }),
  // សមតុល្យអតិថិជន៖ នៅជំពាក់ = ក្រហម មានសញ្ញា (-), សងអស់ = បៃតង (បង្គត់មុន ដើម្បីកុំឲ្យចេញ «-0៛»)
  dc = (v) => ({ h: `<span class="${Math.round(v) > 0 ? 'neg' : 'pos'}">${R(-Math.round(v) || 0)}</span>` });
const T = (h, rows, xc, max = 31) =>
  '<div class=tw' +
  (xc ? ' data-xc="' + xc + '"' : '') +
  '><table><tr>' +
  h.map((x) => `<th>${x}</th>`).join('') +
  '</tr>' +
  // ជួរលើសពី max លាក់នៅលើអេក្រង់ ប៉ុន្តែនៅក្នុងតារាង ដើម្បីឲ្យ Excel/PDF ទាញយកបានគ្រប់ជួរ
  rows
    .map(
      (r, i) =>
        (i < max ? '<tr>' : '<tr hidden>') +
        r.map((c) => `<td>${c && c.h !== undefined ? c.h : esc(c)}</td>`).join('') +
        '</tr>',
    )
    .join('') +
  '</table>' +
  (rows.length > max ? `<p class=mu style="margin:6px 0">បង្ហាញ ${max} ជួរដំបូង ក្នុងចំណោម ${rows.length} ជួរ</p>` : '') +
  '</div>';
const fo = () => S.fuels.map((f) => [f.id, f.name]),
  so = () => S.sup.map((s) => [s.id, s.name]),
  co = () => S.cus.map((c) => [c.id, c.name]),
  fk = (f) => (/ហ្គាស|gas/i.test((f || {}).name || '') ? 'ហ្គាស' : 'ប្រេងរាវ'),
  cof = (k) => [['', '—'], ...S.cus.filter((c) => (c.kind || 'ប្រេងរាវ') == k).map((c) => [c.id, c.name])];
