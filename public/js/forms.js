const M = {
  sales: {
    t: 'កត់ត្រាការលក់ប្រចាំថ្ងៃ',
    flt: (r) =>
      SM || SFU || ST || SD || SCU || SA
        ? (!SM || r.date.startsWith(SM)) &&
          (!SD || r.date == SD) &&
          (!SFU || r.fuel == SFU) &&
          (!ST || r.type == ST) &&
          (!SCU || (SCU == '_g' ? !r.cus : r.cus == SCU))
        : r.date == td(),
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'inv', l: 'លេខវិក្កយបត្រ', t: 'text' },
      { k: 'cus', l: 'អតិថិជន', t: 'select', o: () => cof(fk(S.fuels[0])) },
      {
        k: 'type',
        l: 'ប្រភេទលក់',
        t: 'select',
        o: () => [
          ['រាយ', 'លក់រាយ'],
          ['ដុំ', 'លក់ដុំ'],
        ],
      },
      { k: 'fuel', l: 'ប្រភេទប្រេង', t: 'select', o: fo },
      { k: 'l', l: 'បរិមាណ (លីត្រ)', t: 'number' },
      { k: 'p', l: 'តម្លៃ/លីត្រ (៛)', t: 'number', d: () => S.fuels[0].price },
      { k: 'pay', l: 'វិធីបង់ប្រាក់', t: 'select', o: () => PM },
      { k: 'plate', l: 'ស្លាកលេខរថយន្ត', t: 'select', blank: '— គ្មាន —', o: () => [] }, // ជម្រើសមកពីអតិថិជន (plateSync)
      { k: 'note', l: 'ចំណាំ', t: 'text' },
    ],
    v(r, old) {
      if (r.pay == 'debt' && !r.cus) return 'សូមជ្រើសអតិថិជនសម្រាប់ការលក់ជំពាក់';
      // លក់រាយ៖ តម្លៃតាមការកំណត់ជានិច្ច (កែមិនបាន) លើកលែងកែការលក់ចាស់ដែលរក្សាតម្លៃពេលនោះ។ លក់ដុំ៖ កែបាន
      if (r.type == 'រាយ') r.p = old && old.type == 'រាយ' && old.fuel == r.fuel && old.p > 0 ? old.p : fu(r.fuel).price;
      const f = fu(r.fuel);
      if (Math.round(r.l * 100) > Math.round(stk(f) * 100)) return 'ស្តុកមិនគ្រប់គ្រាន់ (សល់ ' + fl(stk(f)) + ' លីត្រ)';
    },
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['លេខវិក្កយបត្រ', (r) => r.inv || '—'],
      ['អតិថិជន', (r) => (r.cus ? nm('cus', r.cus) : 'ទូទៅ')],
      ['ប្រភេទ', (r) => r.type],
      ['ប្រេង', (r) => fu(r.fuel).name],
      ['លីត្រ', (r) => fl(r.l)],
      ['តម្លៃ/L (៛)', (r) => fmt(r.p)],
      ['សរុប', (r) => R(r.l * r.p)],
      ['បង់ប្រាក់', (r) => PM.find((x) => x[0] == r.pay)[1]],
      [
        'ជំពាក់នៅសល់',
        (r) => {
          if (r.pay != 'debt') return '—';
          const left = debtLeft().get(r.id);
          if (left === undefined) return '—'; // ជួរថ្មីមិនទាន់រក្សាទុក
          return Math.round(left) > 0 ? { h: `<span class=neg>${R(left)}</span>` } : { h: '<span class=pos>សងរួច ✓</span>' };
        },
      ],
      ['ស្លាកលេខ', (r) => r.plate || '—'],
      ['ចំណាំ', (r) => r.note || '—'],
    ],
  },
  meters: {
    t: 'កត់លេខកុងទ័រ / បិទវេន',
    f: [
      // ១ ព័ត៌មានវេន (អ្នកបិទវេនមិនត្រូវបញ្ចូលទេ ព្រោះប្រវត្តិសកម្មភាពកត់ឈ្មោះអ្នកកត់ឲ្យស្រាប់)
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'shift', l: 'វេន', t: 'select', o: () => ['គ្រប់វេន', 'ព្រឹក', 'រសៀល', 'យប់'].map((x) => [x, x]) },
      { k: 'time', l: 'ម៉ោងបិទវេន', t: 'time', d: () => new Date().toTimeString().slice(0, 5) },
      // ២ ម៉ាស៊ីន និងកុងទ័រ
      {
        k: 'pump',
        l: 'ម៉ាស៊ីន',
        t: 'select',
        req: 1, // ទទេពីដំបូង ដើម្បីបង្ខំជ្រើស (កុំភ្លេច → ការលក់ជាប់ម៉ាស៊ីនខុស)
        blank: 'ជ្រើសម៉ាស៊ីន',
        o: () => PUMPS.map((i) => [i, pumpName(i)]),
      },
      { k: 'fuel', l: 'ប្រេង', t: 'select', o: fo },
      { k: 'o', l: 'កុងទ័រដើមគ្រា', t: 'number', z: 1 },
      { k: 'e', l: 'កុងទ័រចុងគ្រា', t: 'number' },
      // ៣ ទឹកប្រាក់ទទួលបានពិតក្នុងវេន (ABA និងជំពាក់ ទទេបាន បើមិនទាន់ផ្ទៀងផ្ទាត់)
      { k: 'cash', l: 'សាច់ប្រាក់ទទួលបានពិត (៛)', t: 'number', z: 1 },
      { k: 'bank', l: 'ABA / ធនាគារ ទទួលបានពិត (៛)', t: 'number', z: 1, nb: 1 },
      { k: 'debt', l: 'ទឹកប្រាក់ជំពាក់ក្នុងវេន (៛)', t: 'number', z: 1, nb: 1 },
      { k: 'note', l: 'ចំណាំ (ពន្យល់លម្អៀង)', t: 'text' },
    ],
    v(r, old) {
      if (r.e <= r.o) return 'កុងទ័រចុងត្រូវធំជាងកុងទ័រដើម';
      // វេនដដែល (ថ្ងៃ ម៉ាស៊ីន វេន) កត់ពីរដងមិនបាន ព្រោះសាច់ប្រាក់ និងលីត្រនឹងរាប់ជាន់
      if (S.meters.some((x) => x.id != r.id && x.date == r.date && x.pump == r.pump && x.shift == r.shift))
        return 'ម៉ាស៊ីននេះមានកត់វេននេះក្នុងថ្ងៃនេះរួចហើយ — សូមកែកំណត់ត្រាចាស់';
      // កុងទ័រដើមត្រូវស្មើកុងទ័រចុងនៃវេនមុន (ម៉ាស៊ីនដដែល)។ មិនស្មើ ព្រមានមួយដង ចុចរក្សាទុកម្តងទៀតដើម្បីបញ្ជាក់
      const prev = S.meters.filter((x) => x.id != r.id && x.pump == r.pump && x.date <= r.date).sort(byDay).pop();
      const key = r.pump + '|' + r.date + '|' + r.o;
      if (prev && Math.abs(prev.e - r.o) > 1e-6 && METERWARN != key) {
        METERWARN = key;
        return `កុងទ័រដើម (${fmt(r.o)}) មិនត្រូវនឹងកុងទ័រចុងវេនមុន (${fmt(prev.e)}, ${dm(prev.date)})។ បើត្រឹមត្រូវ ចុចរក្សាទុកម្តងទៀត`;
      }
      METERWARN = '';
      // កែវេនចាស់ រក្សាតម្លៃលក់ពេលនោះ (លើកលែងតែប្តូរប្រភេទប្រេង)
      r.p = old && old.fuel == r.fuel && old.p > 0 ? old.p : fu(r.fuel).price;
    },
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['វេន', (r) => r.shift],
      ['ម៉ោងបិទ', (r) => r.time || '—'],
      ['ម៉ាស៊ីន', (r) => (r.pump == 4 ? 'ហ្គាស' : r.pump)],
      ['ប្រេង', (r) => fu(r.fuel).name],
      ['ដើម', (r) => fmt(r.o)],
      ['ចុង', (r) => fmt(r.e)],
      ['លីត្រលក់បាន', (r) => fmt(r.e - r.o)],
      ['សាច់ប្រាក់គួរបាន (រួមប្រាក់អតិថិជនសង)', (r) => Rn(cashDue(r))],
      ['សាច់ប្រាក់ពិត', (r) => R(r.cash)],
      ['លម្អៀងសាច់ប្រាក់', (r) => grpCell(r, shiftDev(r))],
      ['ABA ពិត', (r) => (r.bank === '' || r.bank == null ? '—' : R(r.bank))],
      ['លម្អៀង ABA', (r) => devCell(r, 'bank')],
      ['ជំពាក់ក្នុងវេន', (r) => (r.debt === '' || r.debt == null ? '—' : R(r.debt))],
      ['លម្អៀងជំពាក់', (r) => devCell(r, 'debt')],
      ['ចំណាំ', (r) => r.note || '—'],
    ],
  },
  adj: {
    t: 'កែសម្រួលស្តុក (+ ឬ −)',
    flt: (r) =>
      (!AJ.m || r.date.startsWith(AJ.m)) &&
      (!AJ.f || r.fuel == AJ.f) &&
      (!AJ.q || (r.note || '').toLowerCase().includes(AJ.q.toLowerCase())),
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'fuel', l: 'ប្រេង', t: 'select', o: fo },
      { k: 'l', l: 'លីត្រ (អវិជ្ជមាន = ខ្វះ)', t: 'number', neg: 1 },
      { k: 'note', l: 'មូលហេតុ', t: 'text' },
    ],
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['ប្រេង', (r) => fu(r.fuel).name],
      ['លីត្រ', (r) => fl(r.l)],
      ['មូលហេតុ', (r) => r.note],
    ],
  },
  sup: {
    t: 'អ្នកផ្គត់ផ្គង់',
    f: [
      { k: 'name', l: 'ឈ្មោះអ្នកផ្គត់ផ្គង់', t: 'text', req: 1 },
      { k: 'tel', l: 'ទូរស័ព្ទ', t: 'text' },
      { k: 'addr', l: 'អាសយដ្ឋាន', t: 'text' },
      { k: 'od', l: 'បំណុលចាស់ ($)', t: 'number', z: 1 },
    ],
    c: [
      ['ឈ្មោះ', (r) => r.name],
      ['ទូរស័ព្ទ', (r) => r.tel],
      ['អាសយដ្ឋាន', (r) => r.addr || '—'],
      ['បំណុលចាស់ ($)', (r) => USD(num(r.od))],
      ['ទិញសរុប ($)', (r) => USD(sbuy(r))],
      ['បំណុលនៅសល់ ($)', (r) => ({ h: `<span class="${sdebt(r) > 0 ? 'neg' : 'mu'}">${USD(sdebt(r))}</span>` })],
    ],
  },
  buy: {
    t: 'បញ្ជាទិញ / បង្កាន់ដៃចូល',
    flt: (r) =>
      (!BF.y || r.date.slice(0, 4) == BF.y) &&
      (!BF.m || r.date.slice(5, 7) == BF.m) &&
      (!BF.f || r.fuel == BF.f) &&
      (!BF.q.trim() || ((r.inv || '') + ' ' + nm('sup', r.sup)).toLowerCase().includes(BF.q.trim().toLowerCase())),
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'inv', l: 'លេខបង្កាន់ដៃ', t: 'text' },
      { k: 'sup', l: 'អ្នកផ្គត់ផ្គង់', t: 'select', o: so },
      { k: 'fuel', l: 'ប្រេង', t: 'select', o: fo },
      { k: 'qty', l: 'បរិមាណ (លីត្រ)', t: 'number' },
      { k: 'price', l: 'តម្លៃទិញ/តោន ($)', t: 'number' },
      { k: 'tot', l: 'តម្លៃសរុប ($)', t: 'number', z: 1 },
      {
        k: 'paid',
        l: 'ការទូទាត់',
        t: 'select',
        o: () => [
          ['ពេលក្រោយ', 'ពេលក្រោយ'],
          ['ទូទាត់រួច', 'ទូទាត់រួច'],
        ],
      },
      {
        k: 'st',
        l: 'ស្ថានភាព',
        t: 'select',
        o: () => [
          ['ទទួលរួច', 'ទទួលរួច — ចូលស្តុកភ្លាម'],
          ['បញ្ជាទិញ', 'បញ្ជាទិញ — មិនទាន់ចូលស្តុក'],
        ],
      },
    ],
    x: '<p class=mu id=buyprev></p>',
    e: (r) => {
      const lp = num(fu(r.fuel).lpt),
        fx = r.fx || FX();
      return {
        date: r.date,
        inv: r.inv,
        sup: r.sup,
        fuel: r.fuel,
        qty: r.l,
        price: r.tp ? +(r.tp / fx).toFixed(2) : lp > 0 ? +((r.p * lp) / fx).toFixed(2) : '',
        paid: r.paid > 0 && r.paid >= r.l * r.p - 1 ? 'ទូទាត់រួច' : 'ពេលក្រោយ',
        st: r.st,
      };
    },
    // old = កំណត់ត្រាមុនពេលកែ៖ រក្សាអត្រា និងប្រាក់ដែលបានបង់ខ្លះរបស់វា
    v(r, old) {
      if (!r.sup) return 'សូមបន្ថែមអ្នកផ្គត់ផ្គង់ជាមុន';
      const lpt = num(fu(r.fuel).lpt);
      if (lpt <= 0) return 'សូមកំណត់ «លីត្រ/តោន» របស់ ' + fu(r.fuel).name + ' ក្នុងទំព័រស្តុកប្រេង';
      // ការទិញដែលទទួលរួច មិនឲ្យស្តុកលើសចំណុះធុង (ចំណុះ 0 = មិនកំណត់)។ ការបញ្ជាទិញមិនទាន់រាប់ ទាល់តែទទួលទំនិញ
      const f = fu(r.fuel);
      if (r.st == 'ទទួលរួច' && num(f.cap) > 0 && stk(f) + num(r.qty) > num(f.cap) + 1e-6)
        return `លើសចំណុះធុង ${f.name}៖ ចំណុះ ${fl(f.cap)} L · ស្តុកបច្ចុប្បន្ន ${fl(stk(f))} L · ទិញបានអតិបរមា ${fl(Math.max(num(f.cap) - stk(f), 0))} L`;
      delete r.tot;
      r.fx = num(old && old.fx) || FX();
      r.l = r.qty;
      r.t = r.qty / lpt;
      r.tp = r.price * r.fx;
      r.p = r.tp / lpt;
      const part = old && old.paid > 0 && old.paid < old.l * old.p - 1 ? old.paid : 0;
      r.paid = r.paid == 'ទូទាត់រួច' ? Math.round(r.l * r.p) : part;
      delete r.qty;
      delete r.price;
    },
    a: (r) => (r.st == 'បញ្ជាទិញ' ? `<button class=rc data-recv="${r.id}">ទទួលទំនិញ</button>` : ''),
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['បង្កាន់ដៃ', (r) => r.inv],
      ['អ្នកផ្គត់ផ្គង់', (r) => nm('sup', r.sup)],
      ['ប្រេង', (r) => fu(r.fuel).name],
      ['លីត្រ', (r) => fl(r.l)],
      ['តម្លៃ/តោន ($)', (r) => (r.tp ? USD(r.tp / (r.fx || FX())) : '—')],
      ['សរុប ($)', (r) => USD((r.l * r.p) / (r.fx || FX()))],
      [
        'ការទូទាត់',
        (r) => {
          const t = r.l * r.p;
          return r.paid > 0 && r.paid >= t - 1 ? 'ទូទាត់រួច' : r.paid > 0 ? 'ទូទាត់ខ្លះ (' + R(r.paid) + ')' : 'ពេលក្រោយ';
        },
      ],
      ['ស្ថានភាព', (r) => r.st],
    ],
  },
  spay: {
    t: 'ទូទាត់បំណុលទៅអ្នកផ្គត់ផ្គង់',
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'inv', l: 'លេខវិក្កយបត្រ', t: 'text' },
      { k: 'sup', l: 'អ្នកផ្គត់ផ្គង់', t: 'select', o: so },
      {
        k: 'ft',
        l: 'ប្រភេទប្រេងឥន្ធនៈ',
        t: 'select',
        o: () => [
          ['ប្រេងរាវ', 'ប្រេងរាវ (ម៉ាស៊ូត · សាំង 92 · សាំង 95)'],
          ['ហ្គាស', 'ហ្គាស'],
        ],
      },
      { k: 'amt', l: 'ចំនួនទឹកប្រាក់ ($)', t: 'number', usd: 1 },
      { k: 'pay', l: 'វិធីបង់ប្រាក់', t: 'select', o: () => PM.filter((x) => x[0] != 'debt') },
      { k: 'note', l: 'ចំណាំ', t: 'text' },
    ],
    e: (r) => ({ date: r.date, sup: r.sup, inv: r.inv, ft: r.ft, amt: +usd(r.amt, r).toFixed(2), pay: r.pay || 'cash', note: r.note || '' }),
    v: (r, old) => {
      if (!r.sup) return 'សូមបន្ថែមអ្នកផ្គត់ផ្គង់ជាមុន';
      r.fx = num(old && old.fx) || FX();
      return 0;
    },
    flt: (r) => (SR.a || SR.b ? (!SR.a || r.date >= SR.a) && (!SR.b || r.date <= SR.b) : !SF || r.date == SF),
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['លេខវិក្កយបត្រ', (r) => r.inv || '—'],
      ['អ្នកផ្គត់ផ្គង់', (r) => nm('sup', r.sup)],
      ['ប្រភេទប្រេងឥន្ធនៈ', (r) => r.ft || '—'],
      ['ទឹកប្រាក់បានបង់', (r) => USD(usd(r.amt, r))],
      ['វិធីបង់', (r) => (PM.find((x) => x[0] == r.pay) || PM[0])[1]],
      ['ចំណាំ', (r) => r.note || '—'],
    ],
  },
  cus: {
    t: 'អតិថិជនជំពាក់',
    flt: (r) =>
      (!CF.q.trim() || (r.name + ' ' + (r.tel || '')).toLowerCase().includes(CF.q.trim().toLowerCase())) &&
      (!CF.d || S.sales.some((s) => s.cus == r.id && s.date == CF.d)) &&
      (!CF.o || cbal(r) > 0),
    f: [
      { k: 'name', l: 'ឈ្មោះអតិថិជន', t: 'text', req: 1 },
      { k: 'tel', l: 'ទូរស័ព្ទ', t: 'text' },
      { k: 'addr', l: 'អាសយដ្ឋាន', t: 'text' },
      { k: 'plates', l: 'ស្លាកលេខរថយន្ត (ច្រើនឡាន ដាក់ក្បៀសបំបែក)', t: 'text' },
      {
        k: 'kind',
        l: 'ប្រភេទអតិថិជន',
        t: 'select',
        o: () => [
          ['ប្រេងរាវ', 'ប្រេងរាវ (ម៉ាស៊ូត · សាំង 92 · សាំង 95)'],
          ['ហ្គាស', 'ហ្គាស'],
        ],
      },
      {
        k: 'st',
        l: 'ប្រភេទលក់',
        t: 'select',
        o: () => [
          ['ដុំ', 'លក់ដុំ'],
          ['រាយ', 'លក់រាយ'],
        ],
      },
      { k: 'od', l: 'បំណុលចាស់ (៛)', t: 'number', z: 1, editOnly: 1 }, // បង្កើតថ្មី = 0 ; កែបំណុលចាស់បានតាមការកែអតិថិជន
    ],
    // ឈ្មោះជាន់គ្នាមិនបាន (បញ្ជីស្វែងរកប្រវត្តិជំពាក់ប្រើឈ្មោះ ហើយអតិថិជនពីរនាក់នឹងច្រឡំគ្នា)
    v: (r) =>
      S.cus.some((x) => x.id != r.id && x.name.trim().toLowerCase() == r.name.trim().toLowerCase())
        ? 'មានអតិថិជនឈ្មោះនេះរួចហើយ — សូមបន្ថែមអក្សរបំបែក (ឧ. លេខទូរស័ព្ទ ឬតំបន់)'
        : 0,
    c: [
      ['ឈ្មោះ', (r) => r.name],
      ['ទូរស័ព្ទ', (r) => r.tel || '—'],
      ['អាសយដ្ឋាន', (r) => r.addr || '—'],
      ['ស្លាកលេខរថយន្ត', (r) => r.plates || '—'],
      ['ប្រភេទអតិថិជន', (r) => r.kind || '—'],
      ['ប្រភេទលក់', (r) => (r.st == 'រាយ' ? 'លក់រាយ' : 'លក់ដុំ')],
      ['ជំពាក់នៅសល់', (r) => dc(cbal(r))],
    ],
  },
  cpay: {
    t: 'ទទួលប្រាក់ពីអតិថិជន',
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      { k: 'cus', l: 'អតិថិជន', t: 'select', o: co },
      { k: 'amt', l: 'ចំនួនទឹកប្រាក់ (៛)', t: 'number' },
      { k: 'pay', l: 'វិធីបង់ប្រាក់', t: 'select', o: () => PM.filter((x) => x[0] != 'debt') },
      { k: 'note', l: 'ចំណាំ', t: 'text' },
    ],
    v: (r) => (r.cus ? 0 : 'សូមបន្ថែមអតិថិជនជាមុន'),
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['អតិថិជន', (r) => nm('cus', r.cus)],
      ['ទូរស័ព្ទ', (r) => (S.cus.find((c) => c.id == r.cus) || {}).tel || '—'],
      [
        'ប្រភេទប្រេង',
        (r) => [...new Set(S.sales.filter((s) => s.cus == r.cus).map((s) => fu(s.fuel).name))].join(', ') || '—',
      ],
      ['ទឹកប្រាក់(បានសង)', (r) => R(r.amt)],
      ['វិធីបង់', (r) => (PM.find((x) => x[0] == r.pay) || PM[0])[1]],
      ['ចំណាំ', (r) => r.note || '—'],
    ],
  },
  exp: {
    t: 'ចំណាយ / ចំណូលផ្សេងៗ',
    flt: (r) => !EM || r.date.startsWith(EM),
    f: [
      { k: 'date', l: 'ថ្ងៃ', t: 'date', d: td },
      {
        k: 'type',
        l: 'ប្រភេទ',
        t: 'select',
        o: () => [
          ['ចំណាយ', 'ចំណាយ'],
          ['ចំណូល', 'ចំណូលផ្សេង'],
        ],
      },
      // វាយឈ្មោះថ្មីបាន ឬជ្រើសពីបញ្ជី (ប្រភេទលំនាំដើម + ដែលធ្លាប់ប្រើ)
      { k: 'cat', l: 'ចំណាត់ថ្នាក់ (ជ្រើស ឬវាយថ្មី)', t: 'text', req: 1, o: () => expCats().map((x) => [x, x]) },
      { k: 'amt', l: 'ទឹកប្រាក់ (៛)', t: 'number' },
      { k: 'pay', l: 'វិធីបង់ប្រាក់', t: 'select', o: () => PM.filter((x) => x[0] != 'debt') },
      { k: 'note', l: 'ចំណាំ', t: 'text' },
    ],
    c: [
      ['ថ្ងៃ', (r) => dm(r.date)],
      ['ប្រភេទ', (r) => r.type],
      ['ចំណាត់ថ្នាក់', (r) => r.cat],
      ['ទឹកប្រាក់', (r) => cl(r.type == 'ចំណូល' ? r.amt : -r.amt)],
      ['វិធីបង់', (r) => (PM.find((x) => x[0] == r.pay) || PM[0])[1]],
      ['ចំណាំ', (r) => r.note],
    ],
  },
  users: {
    t: 'គណនីអ្នកប្រើប្រាស់',
    f: [
      { k: 'name', l: 'ឈ្មោះបុគ្គលិក', t: 'text', req: 1 },
      { k: 'user', l: 'ឈ្មោះចូលប្រើ', t: 'text', req: 1 },
      { k: 'pw', l: 'ពាក្យសម្ងាត់ (≥៨តួ)', t: 'password', req: 1 },
      { k: 'role', l: 'តួនាទី', t: 'select', o: () => ['ម្ចាស់', 'អ្នកគ្រប់គ្រង', 'បុគ្គលិកលក់', 'គណនេយ្យករ'].map((x) => [x, x]) },
      {
        k: 'on',
        l: 'ស្ថានភាព',
        t: 'select',
        o: () => [
          ['សកម្ម', 'សកម្ម'],
          ['ផ្អាក', 'ផ្អាក'],
        ],
      },
    ],
    a: (r) =>
      r.id == cu().id ? '' : `<button class=rc data-tog='${r.id}'>${r.on == 'សកម្ម' ? 'ផ្អាក' : 'អនុម័ត'}</button>`,
    v(r) {
      if (r.pw.length < 8) return 'ពាក្យសម្ងាត់យ៉ាងតិច ៨តួ';
      if (S.users.some((u) => u.user == r.user)) return 'ឈ្មោះចូលប្រើនេះមានរួចហើយ';
    },
    c: [
      ['ឈ្មោះ', (r) => r.name],
      ['ឈ្មោះចូលប្រើ', (r) => r.user || '—'],
      ['ពាក្យសម្ងាត់', (r) => 'បានកំណត់'],
      ['តួនាទី', (r) => r.role],
      ['ស្ថានភាព', (r) => r.on],
    ],
  },
};
const PG = [
  ['dash', '📊', 'ផ្ទាំងគ្រប់គ្រង'],
  ['sales', '⛽', 'ការលក់ និងបិទវេន'],
  ['stock', '🛢️', 'ស្តុកប្រេង'],
  ['buy', '🚚', 'ការទិញ និង ទូទាត់'],
  ['prices', '💲', 'តម្លៃ និងចំណេញ'],
  ['cus', '👥', 'អតិថិជន និង ទូទាត់'],
  ['exp', '🧾', 'ចំណាយ និងចំណូលផ្សេង'],
  ['fx', '💱', 'អត្រាប្តូរប្រាក់'],
  ['users', '🔐', 'បុគ្គលិក និងសិទ្ធិ'],
  ['rep', '📑', 'របាយការណ៍'],
  ['bak', '💾', 'ការបម្រុងទុកទិន្នន័យ'],
  ['set', '⚙️', 'ការកំណត់'],
  ['help', '📖', 'របៀបប្រើប្រាស់'],
  ['pw', '🔑', 'ប្តូរពាក្យសម្ងាត់'],
];
const ALL = PG.map((p) => p[0]),
  PERM = {
    ម្ចាស់: ALL,
    អ្នកគ្រប់គ្រង: ALL.filter((x) => !['users', 'bak', 'set'].includes(x)),
    បុគ្គលិកលក់: ['dash', 'sales', 'meters', 'stock', 'pw'],
    គណនេយ្យករ: ['dash', 'buy', 'prices', 'cus', 'exp', 'rep', 'fx', 'pw'],
  };
const OWN = 'ម្ចាស់',
  ok = (p) => {
    const u = cu();
    return (
      u.role == OWN ||
      p == 'pw' ||
      p == 'help' || // ទំព័របង្រៀន គ្រប់គណនីឃើញ (គ្មានទិន្នន័យអាជីវកម្ម)
      (p != 'users' &&
        p != 'bak' &&
        p != 'set' &&
        (() => {
          const g = u.pg || PERM[u.role] || [];
          return g.includes(p) || (p == 'sales' && g.includes('meters'));
        })())
    );
  };
let P = 'dash',
  RP = { m: 'd', d: td(), pm: td().slice(0, 7) };
const sec = (c, title, nf) => {
  const m = M[c],
    rows = [...S[c]]
      .reverse()
      .filter(M[c].flt || (() => true))
      .slice(0, 100)
      .map((r) => [
        ...m.c.map((x) => x[1](r)),
        {
          h:
            (m.a ? m.a(r) : '') +
            (c == 'users' ? '' : `<button class=ed data-edit="${c}:${r.id}" title="កែប្រែ">✎ កែ</button>`) +
            `<button class=x data-del="${c}:${r.id}" title="លុប">✕</button>`,
        },
      ]);
  const FH0 =
    `<form data-c="${c}"><div class=g>` +
    m.f
      .filter((f) => !f.hid && !(f.editOnly && !(EDIT && EDIT.c == c))) // editOnly = បង្ហាញតែពេលកែ (មិនបង្ហាញពេលបង្កើតថ្មី)
      .map(
        (f) =>
          `<label>${f.l}` +
          (f.t == 'select'
            ? `<select name="${f.k}">${f.blank ? `<option value="">${f.blank}</option>` : ''}${f
                .o()
                .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
                .join('')}</select>`
            : `<input name="${f.k}" type="${f.t == 'number' ? 'text' : f.t}" ${f.t == 'number' ? 'inputmode=decimal autocomplete=off' : ''} value="${f.d ? f.d() : ''}" ${f.o ? `list="dl_${f.k}"` : ''}>${
                f.o
                  ? `<datalist id="dl_${f.k}">${f
                      .o()
                      .map((o) => `<option value="${esc(o[0])}">`)
                      .join('')}</datalist>`
                  : ''
              }`) +
          '</label>',
      )
      .join('') +
    `</div>${m.x || ''}${EDIT && EDIT.c == c ? '<div class=eb>✎ កំពុងកែប្រែកំណត់ត្រា — កែរួចចុច «រក្សាទុកការកែ»</div><button class=b>💾 រក្សាទុកការកែ</button> <button type=button class="b o" data-a=canc>បោះបង់</button>' : '<button class=b>＋ រក្សាទុក</button>'}${c == 'buy' ? ' <button type=button class="b o" data-a=smo>＋ បន្ថែមអ្នកផ្គត់ផ្គង់</button>' : ''} <span class=fmsg></span></form>`;
  const FH = FH0;
  FORMS[c] = FH;
  return (
    (nf
      ? ''
      : `<div class=card><h3>${title || m.t} ${c == 'cus' || c == 'spay' ? '' : `<small class=mu>(មានសរុប ${S[c].length})</small>`}</h3>${FH}</div>`) +
    (nf
      ? `<div class=card><h3>${title || m.t} ${c == 'cus' || c == 'spay' ? '' : `<small class=mu>(មានសរុប ${S[c].length})</small>`}</h3>`
      : '<div class=card>') +
    (rows.length
      ? T([...m.c.map((x) => x[0]), ''], rows, c == 'users' ? '' : c)
      : '<span class=mu>មិនទាន់មានទិន្នន័យ — បំពេញទម្រង់ខាងលើដើម្បីចាប់ផ្តើម។</span>') +
    '</div>'
  );
};
