// ផ្ទៀងផ្ទាត់ថ្ងៃតែមួយ៖ លីត្រតាមកុងទ័រ ធៀបលីត្រតាមកំណត់ត្រាលក់ ញែកតាមប្រេង (កុំឲ្យកំហុសប្រេងពីរលុបគ្នា)
// ត្រឡប់ [{ f: ប្រេង, ml: លីត្រកុងទ័រ, sl: លីត្រលក់ }] ចំពោះប្រេងដែលមានទិន្នន័យក្នុងថ្ងៃនោះ
const recon = (day) =>
  S.fuels
    .map((f) => ({
      f,
      ml: sm(
        S.meters.filter((x) => x.date == day && x.fuel == f.id),
        (x) => x.e - x.o,
      ),
      sl: sm(
        S.sales.filter((x) => x.date == day && x.fuel == f.id),
        (x) => x.l,
      ),
      // បំបែកតាមប្រភេទលក់ (រាយ / ដុំ)
      rl: sm(
        S.sales.filter((x) => x.date == day && x.fuel == f.id && x.type != 'ដុំ'),
        (x) => x.l,
      ),
      wl: sm(
        S.sales.filter((x) => x.date == day && x.fuel == f.id && x.type == 'ដុំ'),
        (x) => x.l,
      ),
    }))
    .filter((r) => r.ml || r.sl);
// ផ្ទាំងគ្រប់គ្រង៖ អ្វីដែលត្រូវពិនិត្យ (ស្តុកទាប កុងទ័រខុស សាច់ប្រាក់វេនខ្វះ ការទិញមិនទាន់ទទួល)
const dashCheck = () => {
  const items = [],
    add = (page, text) =>
      items.push(
        `<div class=ck><span>⚠ ${esc(text)}</span>${ok(page) ? `<button type=button class="b o" data-p=${page}>មើល</button>` : ''}</div>`,
      ),
    y = new Date();
  y.setDate(y.getDate() - 1);
  for (const f of S.fuels) {
    const p = f.cap ? (stk(f) / f.cap) * 100 : 100;
    if (p < 20) add('stock', `ស្តុកទាប ៖ ${f.name} សល់ ${fl(stk(f))} L (${Math.round(p)}%)`);
  }
  // មើលម្សិលមិញផង ព្រោះវេនយប់ច្រើនតែពិនិត្យនៅព្រឹកបន្ទាប់ (បុគ្គលិកលក់ឃើញតែថ្ងៃនេះ)
  for (const day of isSeller() ? [td()] : [td(), ds(y)]) {
    const shifts = S.meters.filter((x) => x.date == day);
    if (!shifts.length) continue;
    for (const r of recon(day))
      if (r.ml && Math.abs(r.ml - r.sl) >= 0.01)
        add('sales', `កុងទ័រខុសពីកំណត់ត្រាលក់ (${dm(day)} · ${r.f.name}) ៖ ${fl(r.ml - r.sl)} L`);
    // ត្រួតពិនិត្យតាមវេន (ថ្ងៃ + វេន) មួយដងក្នុងមួយវេន មិនថាមានប៉ុន្មានម៉ាស៊ីន
    for (const x of shifts.filter((m, k) => shifts.findIndex((n) => n.shift == m.shift) == k)) {
      const dev = shiftDev(x),
        cash = dev == null ? 0 : Math.round(dev);
      if (cash < 0) add('sales', `សាច់ប្រាក់វេនខ្វះ (${dm(day)} · ${x.shift}) ៖ ${R(cash)}`);
      // ABA និងជំពាក់៖ ព្រមានទាំងខ្វះ និងលើស (លើស = ប្រហែលភ្លេចកត់ការលក់ ខ្វះ = កត់លើស ឬមិនទាន់ទទួល)
      for (const [pay, name] of [['bank', 'ABA'], ['debt', 'ជំពាក់']]) {
        const d = payDev(x, pay);
        if (d != null && Math.round(d) != 0)
          add('sales', `${name}វេនមិនត្រូវនឹងការលក់ (${dm(day)} · ${x.shift}) ៖ ${d < 0 ? 'ខ្វះ' : 'លើស'} ${R(Math.abs(Math.round(d)))}`);
      }
    }
  }
  const waiting = S.buy.filter((b) => b.st == 'បញ្ជាទិញ');
  if (ok('buy') && waiting.length)
    add('buy', `ការបញ្ជាទិញមិនទាន់ទទួល ៖ ${waiting.length} (${fl(sm(waiting, (b) => b.l))} L)`);
  return `<div class=card><h3>ត្រូវពិនិត្យ</h3>${items.join('') || '<span class=pos>✔ គ្មានអ្វីត្រូវពិនិត្យ</span>'}</div>`;
};
// ផ្ទាំងគ្រប់គ្រង៖ ការលក់ថ្ងៃនេះ (d = pl(ថ្ងៃនេះ))
const dashToday = (d) => {
  const paid = (m) =>
    R(
      sm(
        d.s.filter((x) => x.pay == m),
        (x) => x.l * x.p,
      ),
    );
  return `<h3 style="margin:0 0 8px">ថ្ងៃនេះ (${dm(td())})</h3><div class="kp dk"><div><small>លក់សរុប</small><b>${R(d.rev)}</b></div><div><small>លីត្រ</small><b>${fl(d.l)} L</b></div><div><small>សាច់ប្រាក់</small><b>${paid('cash')}</b></div><div><small>ធនាគារ / ABA</small><b>${paid('bank')}</b></div><div class=w><small>ជំពាក់ថ្មី</small><b>${paid('debt')}</b></div></div>`;
};
// មាតិកាទំព័រ «របៀបប្រើប្រាស់» ៖ [ទំព័រ, ចំណងជើង, ជំហាន...]។ បង្ហាញតែទំព័រដែលអ្នកប្រើមានសិទ្ធិ (ok)
const HELP = [
  [
    'dash',
    'ផ្ទាំងគ្រប់គ្រង — មើលស្ថានភាពភ្លាមៗ',
    'ផ្នែក «ត្រូវពិនិត្យ» ប្រាប់អ្វីដែលត្រូវធ្វើ៖ ស្តុកជិតអស់ លេខកុងទ័រមិនត្រូវនឹងការលក់ ប្រាក់វេនខ្វះ ABA/ជំពាក់វេនមិនត្រូវ និងបញ្ជាទិញមិនទាន់ទទួល។ ចុច «មើល» ដើម្បីទៅទំព័រពាក់ព័ន្ធ។',
    '«ថ្ងៃនេះ» បង្ហាញការលក់សរុប លីត្រ សាច់ប្រាក់ ABA និងបំណុលថ្មី។ ខាងក្រោមមានស្តុកក្នុងស៊ីទែន ខែនេះ និងបំណុល ព្រមទាំងក្រាហ្វ។',
  ],
  [
    'sales',
    'ការលក់ និងបិទវេន',
    'កត់ការលក់៖ ជ្រើសថ្ងៃ ប្រភេទលក់ ប្រេង វាយចំនួនលីត្រ និងតម្លៃ/លីត្រ រួចជ្រើសវិធីបង់ប្រាក់ ហើយចុច «រក្សាទុក»។',
    'បើលក់ជំពាក់ ត្រូវជ្រើសអតិថិជន។ «លក់រាយ» ប្រើតម្លៃតាមការកំណត់ក្នុងទំព័រ «តម្លៃ និងចំណេញ» (ប្រអប់តម្លៃចាក់សោ កែមិនបាន)។ «លក់ដុំ» កែតម្លៃបាន ហើយបុគ្គលិកលក់អាចបញ្ចុះបានតែមិនលើសតម្លៃកំណត់។',
    'សាច់ប្រាក់ និង ABA «គួរបាន» ក្នុងការបិទវេន រួមទាំងប្រាក់ដែលអតិថិជនសងក្នុងថ្ងៃនោះតាមវិធីបង់ (ទំព័រ «អតិថិជន និង ទូទាត់»)។ ការសងមិនកត់វេន ដូច្នេះចែកតាមលីត្រកុងទ័រនៃថ្ងៃនោះ។ សរុបថ្ងៃត្រូវគ្នា ទោះប្រាក់ត្រូវបានទទួលក្នុងវេនផ្សេង។',
    'ក្នុងតារាងកត់ត្រាការលក់ ជួរ «ជំពាក់នៅសល់» បង្ហាញចំនួនដែលអតិថិជននៅមិនទាន់សងតាមការលក់ជំពាក់នីមួយៗ ឬ «សងរួច ✓» ហើយប្រអប់ «លុយជំពាក់នៅសល់» ខាងលើបូកតែចំនួនដែលនៅមិនទាន់សង។ ការសងដែលកត់ជាចំនួនរួមរបស់អតិថិជន ត្រូវកាត់ពីបំណុលចាស់បំផុតមុន (ជាការបង្ហាញ មិនប្រែទិន្នន័យ)។',
    'បុគ្គលិកលក់ បន្ថែម កែ ឬលុបបានតែការលក់ថ្ងៃនេះ។ ការលក់ថ្ងៃមុនដែលភ្លេចកត់ ត្រូវឲ្យម្ចាស់ ឬអ្នកគ្រប់គ្រងបញ្ចូល។',
    'ចុងវេន៖ នៅផ្នែក «កត់លេខកុងទ័រ / បិទវេន» (នៅលើគេ) ជ្រើសម៉ាស៊ីន ប្រេង កត់កុងទ័រដើម/ចុង និងទឹកប្រាក់ពិត (សាច់ប្រាក់ ABA ជំពាក់)។ ABA និងជំពាក់ទុកទទេបាន បើមិនទាន់ផ្ទៀងផ្ទាត់។ ប្រព័ន្ធប្រៀបធៀបលីត្រកុងទ័រជាមួយលីត្រលក់ តាមប្រេង ក្នុងកាត «ផ្ទៀងផ្ទាត់ថ្ងៃតែមួយ» នៅក្រោម ហើយបង្ហាញលម្អៀងសាច់ប្រាក់ ABA ជំពាក់ក្នុងតារាង។ បើខុសគ្នា ត្រូវរកមើលការលក់ដែលភ្លេច ឬកត់ខុស។',
    'ប្រព័ន្ធមិនអនុញ្ញាតលក់លើសស្តុកដែលមាន។',
  ],
  [
    'stock',
    'ស្តុកប្រេង',
    'មើលស្តុកសល់តាមប្រភេទប្រេង និងធុង ។ ស្តុកកើនតាមការទិញចូល ហើយថយតាមការលក់។',
    'បើស្តុកក្នុងប្រព័ន្ធមិនត្រូវនឹងស្តុកពិត ត្រូវកត់ការកែតម្រូវស្តុក៖ ជ្រើសថ្ងៃ ប្រេង វាយលីត្រ (អវិជ្ជមាន = ខ្វះ) និងសរសេរមូលហេតុ។',
  ],
  [
    'buy',
    'ការទិញ និង ទូទាត់',
    'បញ្ជាទិញ / បង្កាន់ដៃចូល៖ កត់ថ្ងៃ លេខវិក្កយបត្រ អ្នកផ្គត់ផ្គង់ ប្រេង បរិមាណ និងតម្លៃ។ អត្រា ៛/$ ពេលទិញត្រូវរក្សាទុកជាមួយកំណត់ត្រា។',
    '«ទូទាត់បំណុលទៅអ្នកផ្គត់ផ្គង់» ប្រើកត់ការបង់ប្រាក់។ «បំណុលនៅសល់» បង្ហាញចំនួនដែលនៅជំពាក់។ បំណុលមុនប្រើប្រព័ន្ធ បញ្ចូលក្នុង «បំណុលចាស់ ($)» ពេលបន្ថែម ឬកែអ្នកផ្គត់ផ្គង់។',
    'ស្វែងរកតាមឈ្មោះ/លេខវិក្កយបត្រ ឆ្នាំ ខែ និងប្រភេទប្រេង ហើយចុច «ស្វែងរក»។ «សរុបតម្លៃទិញ» ប្រែតាមលទ្ធផល។ ប៊ូតុង «ទាញយក Excel» និង «PDF» យកតារាងដែលកំពុងបង្ហាញ។',
  ],
  [
    'prices',
    'តម្លៃ និងចំណេញ',
    'កំណត់តម្លៃលក់ និងថ្លៃដើមតាមប្រភេទប្រេង ។ តម្លៃលក់នេះជាកម្រិតខ្ពស់បំផុតដែលបុគ្គលិកលក់អាចលក់បាន។',
    'ប្រព័ន្ធគណនាចំណេញដុលតាមប្រភេទប្រេង ដោយយកថ្លៃដើមតាមលំដាប់ចូលមុន-ចេញមុន (FIFO)។',
  ],
  [
    'cus',
    'អតិថិជន និង ទូទាត់',
    'បង្កើតអតិថិជនថ្មីដោយចុច «＋ បង្កើតអតិថិជនថ្មី» (ឈ្មោះ ទូរស័ព្ទ អាសយដ្ឋាន ស្លាកលេខ ប្រភេទ)។ បំណុលចាស់កែបានតាមប៊ូតុងកែអតិថិជន។',
    'អតិថិជនសងលុយ៖ កត់ក្នុង «ទូទាត់ប្រាក់សងពីអតិថិជន» ។ «ប្រវត្តិជំពាក់តាមថ្ងៃ» បង្ហាញការលក់ជំពាក់ម្តងមួយៗ ហើយអាចស្វែងរកតាមអតិថិជន ឬខែ។',
    'បន្ទាត់ «ទឹកប្រាក់ជំពាក់ដែលនៅសល់» ក្រហម = នៅជំពាក់ ហើយបៃតង = សងគ្រប់ហើយ។',
  ],
  [
    'exp',
    'ចំណាយ និងចំណូលផ្សេង',
    'កត់ចំណាយ ឬចំណូលក្រៅពីការលក់ប្រេង។ ជ្រើសប្រភេទ ថ្ងៃ ចំណាត់ថ្នាក់ និងទឹកប្រាក់ (៛) ហើយអាចសរសេរចំណាំ។ ស្វែងរកតាមខែបាន។',
    '«ចំណាយ» ជាប្រាក់ចេញ ឧ. ប្រាក់ខែ ថ្លៃអគ្គិសនី ថ្លៃទឹក ថ្លៃថែទាំ ថ្លៃជួល បង់ពន្ធ។ បង្ហាញជាលេខក្រហម (ដក)។',
    '«ចំណូលផ្សេង» ជាប្រាក់ចូលដែលមិនមែនមកពីការលក់ប្រេង ឧ. ប្រាក់ជួលទីតាំង លក់ធុង ឬសំណល់ ប្រាក់អ្នកផ្គត់ផ្គង់សងមកវិញ។ បង្ហាញជាលេខបៃតង (បូក)។ កុំកត់ការលក់ប្រេងនៅទីនេះ ត្រូវកត់ក្នុងទំព័រ «ការលក់»។',
    'ចំណេញសុទ្ធ = ការលក់ − ថ្លៃដើមប្រេង + ចំណូលផ្សេង − ចំណាយ។ ចំណូលផ្សេង និងចំណាយត្រូវគិតក្នុង «ចំណេញក្រោយដកចំណាយ» (ទំព័រ «តម្លៃ និងចំណេញ») «ចំណេញសុទ្ធ» (ទំព័រ «របាយការណ៍») និង «ចំណេញសុទ្ធខែនេះ» (ផ្ទាំងគ្រប់គ្រង)។ ចំណេញដុលគិតតែពីការលក់ ដក ថ្លៃដើមប្រេង។',
  ],
  [
    'fx',
    'អត្រាប្តូរប្រាក់',
    'កំណត់អត្រា $ ↔ ៛ បច្ចុប្បន្ន។ ការទិញ និងការបង់ប្រាក់អ្នកផ្គត់ផ្គង់ ទុកអត្រាពេលកត់ ដូច្នេះការប្តូរអត្រាថ្មីមិនប៉ះពាល់កំណត់ត្រាចាស់ទេ។',
  ],
  [
    'rep',
    'របាយការណ៍',
    'មើលសរុបតាមថ្ងៃ ឬខែ៖ ការលក់តាមប្រេង តាមវិធីបង់ប្រាក់ ការបិទវេន ការទិញចូល បំណុល និងស្តុកបច្ចុប្បន្ន។ អាចបោះពុម្ព ឬទាញយក។',
  ],
  [
    'users',
    'បុគ្គលិក និងសិទ្ធិ (ម្ចាស់ប៉ុណ្ណោះ)',
    'បង្កើតគណនីបុគ្គលិក កំណត់តួនាទី និងធីកទំព័រដែលគាត់អាចប្រើ។ ប្រព័ន្ធពិនិត្យសិទ្ធិនៅ server ដូច្នេះការលាក់ទំព័រមានប្រសិទ្ធភាពពិតប្រាកដ។',
    'គណនីដែលស្នើសុំបង្កើតថ្មី ត្រូវរង់ចាំម្ចាស់អនុម័ត។ «ប្រវត្តិសកម្មភាព» កត់ថាអ្នកណាបានកែអ្វី។',
  ],
  [
    'bak',
    'ការបម្រុងទុកទិន្នន័យ (ម្ចាស់ប៉ុណ្ណោះ)',
    'server បម្រុងទុកស្វ័យប្រវត្តិទៅ data/backups។ គួរទាញយកឯកសារ Database (depot.db) ទុកក្នុង USB ឬ Drive ជាប្រចាំ ព្រោះថតតែមួយមិនការពារពីកុំព្យូទ័រខូច។',
    'ស្ដារវិញ៖ ជ្រើសឯកសារ .db រួចចុច «ស្ដារពីឯកសារ .db» ពីរដង។ វាជំនួសទិន្នន័យ និងគណនីទាំងអស់ ហើយត្រូវចូលប្រើឡើងវិញ។ មុនជំនួស server ទុកច្បាប់ចាស់ (before-…) ឲ្យស្ដារត្រឡប់វិញបាន។',
  ],
  [
    'set',
    'ការកំណត់ (ម្ចាស់ប៉ុណ្ណោះ)',
    'ប្តូរឈ្មោះដេប៉ូដែលបង្ហាញលើទំព័រ និងរបាយការណ៍។',
  ],
  [
    'pw',
    'ប្តូរពាក្យសម្ងាត់',
    'ពាក្យសម្ងាត់ថ្មីយ៉ាងតិច ៨តួ។ កុំប្រាប់អ្នកដទៃ ហើយចុច «ចាកចេញ» ពេលឈប់ប្រើកុំព្យូទ័រជាមួយគេ។',
  ],
];
const V = {
  dash() {
    if (isSeller()) DN.m = DN.d = DN.f = ''; // កុំឲ្យនៅសល់ការស្វែងរករបស់អ្នកប្រើមុន
    const t = td(),
      d = pl(t),
      m = pl(t.slice(0, 7));
    const mf = (g) =>
      '<span style="display:block;margin-top:6px;font-size:13px;line-height:1.6">' +
      S.fuels
        .map((fx) => {
          const ss = S.sales.filter((s) => s.fuel == fx.id && s.date.startsWith(td().slice(0, 7)));
          return (
            esc(fx.name) +
            ' ៖ <b style="display:inline;font-size:inherit">' +
            g({ rev: sm(ss, (s) => s.l * s.p), l: sm(ss, (s) => s.l) }) +
            '</b>'
          );
        })
        .join('<br>') +
      '</span>';
    // ប្រអប់លុយបង្ហាញតែពេលមានសិទ្ធិ — ត្រូវនឹង hideMoney() នៅ server ដែលមិនផ្ញើទិន្នន័យនោះមក
    const profit =
        ok('prices') || ok('rep')
          ? `<div><small>ចំណេញសុទ្ធខែនេះ</small><b class="${m.net < 0 ? 'neg' : ''}">${R(m.net)}</b></div>`
          : '',
      cusDebt =
        ok('cus') || ok('rep') ? `<div class=w><small>អតិថិជនជំពាក់</small><b>${R(sm(S.cus, cbal))}</b></div>` : '',
      supDebt =
        ok('buy') || ok('prices') || ok('rep')
          ? `<div class=w><small>បំណុលអ្នកផ្គត់ផ្គង់</small><b>${USD(sm(S.sup, sdebt))}</b></div>`
          : '';
    const month = `<h3 style="margin:0 0 8px">ខែនេះ និងបំណុល</h3><div class="kp dk"><div><small>ការលក់ក្នុងខែនេះ</small><b>${R(m.rev)}</b>${mf((f) => R(f.rev))}</div><div><small>លីត្រក្នុងខែនេះ</small><b>${fl(m.l)} L</b>${mf((f) => fl(f.l) + ' L')}</div>${profit}${cusDebt}${supDebt}</div>`;
    return `${dashCheck()}${dashToday(d)}<div class=card><h3>ស្តុកប្រេងក្នុងស៊ីទែន</h3>${S.fuels
   .map((f) => {
     const s = stk(f),
       p = f.cap ? Math.max(0, Math.min(100, (s / f.cap) * 100)) : 0;
     return `<div><b>${esc(f.name)}</b> — ${fmt(s)} / ${fmt(f.cap)} L (${Math.round(p)}%)${p < 20 ? ' <span class=neg>⚠ ស្តុកទាប</span>' : ''}<div class=bar><i class="${p < 20 ? 'lo' : ''}" style="width:${p}%"></i></div></div>`;
   })
   .join('')}</div>
 ${month}
 <div class=card><h3 style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><span>ការលក់ធៀបតាមប្រភេទប្រេង (លីត្រ)</span><select id=cpsel style="width:auto;font-size:14px">${[
   ['7d', '៧ ថ្ងៃចុងក្រោយ'],
   ['30d', '១ ខែចុងក្រោយ (៣០ ថ្ងៃ)'],
   ['3m', '៣ ខែចុងក្រោយ'],
   ['6m', '៦ ខែចុងក្រោយ'],
   ['12m', '១ ឆ្នាំចុងក្រោយ'],
 ]
   .map((o) => `<option value=${o[0]}${CP == o[0] ? ' selected' : ''}>${o[1]}</option>`)
   .join('')}</select></h3>${(() => {
   const dy = CP == '7d' || CP == '30d',
     N = { '7d': 7, '30d': 30, '3m': 3, '6m': 6, '12m': 12 }[CP] || 6,
     bw = dy ? 20 : 28,
     C = ['#ffb300', '#1f8bff', '#12c26b', '#ff3b4e', '#a259ff', '#8fa3b5'],
     ms = [...Array(N)].map((_, i) => {
       const x = new Date();
       if (dy) x.setDate(x.getDate() - (N - 1) + i);
       else {
         x.setDate(1);
         x.setMonth(x.getMonth() - (N - 1) + i);
       }
       const k = ds(x).slice(0, dy ? 10 : 7);
       const per = S.fuels.map((f) =>
         sm(
           S.sales.filter((s) => s.fuel == f.id && s.date.startsWith(k)),
           (s) => num(s.l),
         ),
       );
       return { k: dy ? dm(k).slice(0, 5) : k.slice(5) + '/' + k.slice(2, 4), per, t: per.reduce((a, v) => a + v, 0) };
     }),
     mx = Math.max(...ms.map((m) => Math.max(...m.per)), 1);
   return `<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:8px">${S.fuels.map((f, i) => `<span><i style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${C[i % 6]};margin-right:4px;vertical-align:-1px"></i>${esc(f.name)}</span>`).join('')}</div><div style="overflow-x:auto;padding-bottom:4px"><div style="display:flex;gap:10px;align-items:flex-end;min-width:${ms.length * (S.fuels.length * bw + 10)}px">${ms.map((m, k) => `<div title="${m.k}" style="flex:none;width:${S.fuels.length * bw}px;font-size:10px;color:var(--mu);text-align:center"><div style="display:flex;align-items:flex-end;height:150px">${m.per.map((v, i) => `<div style="width:${bw}px;height:auto;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch;font-size:${dy ? 8 : 9}px;overflow:visible"><span>${v ? fmt(v) : ''}</span><i style="display:block;height:${Math.round((v / mx) * 120)}px;background:${C[i % 6]};border-radius:3px 3px 0 0;min-height:${v ? 2 : 0}px"></i></div>`).join('')}</div><div style="height:auto;margin-top:2px">${m.k}</div></div>`).join('')}</div></div><p class=mu style="margin:6px 0 0">សរុប ៖ <b>${fmt(ms.reduce((a, m) => a + m.t, 0))} L</b></p>`;
 })()}</div>
 <div class=card><h3>ការលក់តាមប្រភេទប្រេង (${DN.m || DN.d || DN.f ? 'លទ្ធផលស្វែងរក' : '៣០ ថ្ងៃចុងក្រោយ'})</h3>${isSeller() ? '' : `<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:180px">ស្វែងរកតាមខែ<input id=dnm type=month value="${DN.m}"></label><label style="width:180px">ស្វែងរកតាមថ្ងៃ<input id=dnd type=date value="${DN.d}"></label><label style="width:170px">ប្រភេទប្រេង<select id=dnf><option value="">ទាំងអស់</option>${S.fuels.map((f) => `<option value="${esc(f.id)}"${DN.f == f.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label><button type=button class=b data-a=dns style="height:39px;padding-top:0;padding-bottom:0">ស្វែងរក</button><button type=button class="b o" data-a=dnc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button></div>`}${(() => {
   const x0 = new Date();
   x0.setDate(x0.getDate() - 29);
   const k0 = ds(x0),
     hs = DN.m || DN.d || DN.f,
     rs = S.fuels.map((f) => {
       const q = S.sales.filter(
         (s) =>
           s.fuel == f.id &&
           (DN.f ? f.id == DN.f : true) &&
           (hs ? (!DN.m || s.date.startsWith(DN.m)) && (!DN.d || s.date == DN.d) : s.date >= k0),
       );
       return { n: f.name, l: sm(q, (s) => num(s.l)), v: sm(q, (s) => num(s.l) * num(s.p)) };
     }),
     mv = Math.max(...rs.map((r) => r.v), 1),
     tv = sm(rs, (r) => r.v) || 1;
   const C = ['#ffb300', '#1f8bff', '#12c26b', '#ff3b4e', '#a259ff', '#8fa3b5'];
   let ac = 0;
   const g = sm(rs, (r) => r.v)
     ? rs
         .map((r, i) => {
           const s = ac;
           ac += (r.v / tv) * 100;
           return C[i % 6] + ' ' + s + '% ' + ac + '%';
         })
         .join(',')
     : '#d9dde2 0 100%';
   return `<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap"><div style="position:relative;width:170px;height:170px;border-radius:50%;background:conic-gradient(${g});flex:none"><div style="position:absolute;inset:38px;border-radius:50%;background:var(--sf);display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px;line-height:1.3"><span>សរុប<br><b>${R(sm(rs, (r) => r.v))}</b></span></div></div><div style="flex:1;min-width:200px">${rs.map((r, i) => `<div style="margin:6px 0"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${C[i % 6]};margin-right:6px"></span><b>${esc(r.n)}</b> — ${Math.round((r.v / tv) * 100)}%<br><small class=mu>${fmt(r.l)} L · ${R(r.v)}</small></div>`).join('')}</div></div>`;
 })()}</div></div>`;
  },
  sales: () => {
    // បុគ្គលិកលក់ឃើញតែការលក់ថ្ងៃនេះ (គ្មានការស្វែងរក)
    if (isSeller()) {
      SA = 0;
      SM = SFU = ST = SD = SCU = '';
    }
    const s = sec('sales'),
      k = '</form></div><div class=card>',
      i = s.indexOf(k),
      n = S.sales.filter(M.sales.flt).length,
      bar = `<h3>បង្ហាញកត់ត្រាការលក់</h3><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0">${isSeller() ? '' : `<label style="width:190px">ស្វែងរកតាមខែ<input id=smin type=month value="${SM}"></label><label style="width:190px">ស្វែងរកតាមថ្ងៃ<input id=sdin type=date value="${SD}"></label><label style="width:170px">ប្រភេទប្រេង<select id=sfin><option value="">ទាំងអស់</option>${S.fuels.map((f) => `<option value="${esc(f.id)}"${SFU == f.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label><label style="width:190px">អតិថិជន<select id=scin><option value="">ទាំងអស់</option><option value="_g"${SCU == '_g' ? ' selected' : ''}>ទូទៅ</option>${S.cus.map((c) => `<option value="${esc(c.id)}"${SCU == c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label style="width:150px">ប្រភេទលក់<select id=stin><option value="">ទាំងអស់</option><option value="រាយ"${ST == 'រាយ' ? ' selected' : ''}>លក់រាយ</option><option value="ដុំ"${ST == 'ដុំ' ? ' selected' : ''}>លក់ដុំ</option></select></label><button type=button class=b data-a=sms style="height:39px;padding-top:0;padding-bottom:0">ស្វែងរក</button><button type=button class="b o" data-a=smc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button>`}<span class=mu>${SM || SFU || ST || SD || SCU || SA ? `រកឃើញ ${n} ក្នុងចំណោម ${S.sales.length}` : `បង្ហាញការលក់ថ្ងៃនេះ (${dm(td())}) ៖ ${n} ក្នុងចំណោម ${S.sales.length}${isSeller() ? '' : ' · ចុច «ស្វែងរក» ដោយមិនជ្រើសអ្វី ដើម្បីមើលទាំងអស់'}`}</span></div><div class=xb data-pre=1 style="align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0 12px"><div style="display:flex;flex-direction:column;padding:8px 18px;border-radius:12px;border-left:5px solid var(--gn);background:color-mix(in srgb,var(--gn) 12%,transparent)"><small style="font-size:13px;opacity:.8">លុយជាក់ស្តែង</small><b style="font-size:18px;line-height:1.2;color:var(--gn)">${R(
        sm(
          S.sales.filter(M.sales.flt).filter((x) => x.pay != 'debt'),
          (x) => x.l * x.p,
        ),
      )}</b></div><div style="display:flex;flex-direction:column;padding:8px 18px;margin-right:auto;border-radius:12px;border-left:5px solid var(--rd);background:color-mix(in srgb,var(--rd) 12%,transparent)"><small style="font-size:13px;opacity:.8">លុយជំពាក់នៅសល់</small><b style="font-size:18px;line-height:1.2;color:var(--rd)">${R(
        // ចំនួនដែលអតិថិជននៅមិនទាន់សង (ក្រោយកាត់ការសងរួច) មិនមែនតម្លៃដើមនៃការលក់ជំពាក់ទេ
        sm(
          S.sales.filter(M.sales.flt).filter((x) => x.pay == 'debt'),
          (x) => debtLeft().get(x.id) ?? x.l * x.p,
        ),
      )}</b></div></div>`;
    // លំដាប់៖ កុងទ័រ/បិទវេន (លើគេ) → ការលក់ → ផ្ទៀងផ្ទាត់
    return V.meters() + (i < 0 ? s : s.slice(0, i + k.length) + bar + s.slice(i + k.length)) + V.recon();
  },
  // ប្លុកកត់កុងទ័រ / បិទវេន (ទម្រង់ + តារាង)
  meters() {
    return sec('meters').replace(
      '</form></div><div class=card>',
      '</form><hr style="border:0;border-top:1px solid var(--bd,#ddd);margin:14px 0">',
    );
  },
  // កាតផ្ទៀងផ្ទាត់ថ្ងៃតែមួយ (នៅក្រោមការលក់)
  recon() {
    // ថ្ងៃនេះ ញែកតាមប្រេង៖ លីត្រកុងទ័រ ធៀបលីត្រលក់ (ខុសគ្នា ≠ 0 → ក្រហម)
    const days = [td()],
      rows = days.flatMap((d) =>
        recon(d).map((r) => {
          const diff = r.ml - r.sl;
          return [
            dm(d),
            r.f.name,
            r.ml ? fl(r.ml) : { h: '<span class=mu>មិនទាន់កត់</span>' },
            fl(r.sl),
            r.rl ? fl(r.rl) : '—',
            r.wl ? fl(r.wl) : '—',
            { h: `<span class="${Math.abs(diff) < 0.01 ? 'pos' : 'neg'}">${Math.abs(diff) < 0.01 ? '✓' : fl(diff) + ' L'}</span>` },
          ];
        }),
      );
    return (
      `<div class=card><h3>ផ្ទៀងផ្ទាត់ថ្ងៃតែមួយ (កុងទ័រ ប្រៀបធៀបនឹងការលក់ ញែកតាមប្រេង) ថ្ងៃនេះ</h3>` +
      (rows.length ? T(['ថ្ងៃ', 'ប្រេង', 'លីត្រតាមកុងទ័រ', 'លីត្រតាមកំណត់ត្រាលក់', 'លក់រាយ (L)', 'លក់ដុំ (L)', 'ខុសគ្នា'], rows) : '<span class=mu>ថ្ងៃនេះមិនទាន់មានកុងទ័រ ឬការលក់</span>') +
      '</div>'
    );
  },
  // «កែសម្រួលស្តុក» + ប្រអប់ស្វែងរក (ខែ · ប្រេង · មូលហេតុ) រវាងទម្រង់ និងតារាង ដូចទំព័រចំណាយ
  adjSec() {
    const e = sec('adj'),
      k = '</form></div><div class=card>',
      i = e.indexOf(k);
    if (i < 0) return e;
    const on = AJ.m || AJ.f || AJ.q,
      n = S.adj.filter(M.adj.flt).length,
      bs = 'height:39px;padding-top:0;padding-bottom:0';
    return (
      e.slice(0, i + k.length) +
      `<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:170px">ស្វែងរកតាមខែ<input id=ajm type=month value="${AJ.m}"></label><label style="width:170px">ប្រេង<select id=ajf><option value="">ទាំងអស់</option>${S.fuels.map((f) => `<option value="${f.id}" ${AJ.f == f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label><label style="width:220px">មូលហេតុ<input id=ajq maxlength=60 autocomplete=off value="${esc(AJ.q)}"></label><button type=button class=b data-a=ajs style="${bs}">🔍 ស្វែងរក</button> <button type=button class="b o" data-a=ajc style="${bs}">សម្អាត</button></div>${on ? `<p class=mu>រកឃើញ ${n} ក្នុងចំណោម ${S.adj.length}</p>` : ''}` +
      e.slice(i + k.length)
    );
  },
  stock() {
    return (
      `<div class=card><h3>ស្តុកតាមប្រភេទប្រេង / ធុង</h3>` +
      T(
        ['ប្រេង', 'ស្តុកដើម (L)', 'ចំណុះធុង (L)', 'លីត្រ/តោន', 'ទិញចូល', 'លក់', 'កែសម្រួល', 'ស្តុកសល់'],
        S.fuels.map((f) => [
          f.name,
          { h: `<input type=number data-fid="${f.id}" data-k=open value="${f.open}">` },
          { h: `<input type=number data-fid="${f.id}" data-k=cap value="${f.cap}">` },
          {
            h: `<input type=number data-fid="${f.id}" data-k=lpt value="${f.lpt || 0}" readonly tabindex=-1 title="បិទមិនឱ្យកែ" style="opacity:.7;cursor:not-allowed">`,
          },
          fl(
            sm(
              S.buy.filter((b) => b.fuel == f.id && b.st == 'ទទួលរួច'),
              (b) => b.l,
            ),
          ),
          fl(
            sm(
              S.sales.filter((x) => x.fuel == f.id),
              (x) => x.l,
            ),
          ),
          fl(
            sm(
              S.adj.filter((a) => a.fuel == f.id),
              (a) => a.l,
            ),
          ),
          { h: `<b>${fl(stk(f))} L</b>` },
        ]),
      ) +
      '<p class=mu>ស្តុកសល់ = ស្តុកដើម + ទិញចូល − លក់ ± កែសម្រួល។ រាល់ការទិញដែលជ្រើស «ទទួលរួច» ចូលស្តុកដោយស្វ័យប្រវត្តិ ដូច្នេះមិនបាច់បញ្ចូលស្តុកម្តងទៀតទេ។ «លីត្រ/តោន» គឺចំនួនលីត្រក្នុងប្រេង ១ តោន (ឧ. ម៉ាស៊ូត ប្រហែល ១,១៩០) ប្រើបំលែងពេលទិញជាតោន។ ចំនួនពិតអាស្រ័យលើអ្នកផ្គត់ផ្គង់ សូមយកតាមបង្កាន់ដៃ។</p></div>' +
      V.adjSec()
    );
  },
  buy: () => {
    const sp = sec('spay').replace('<h3>', '<h3 style="font-size:25px">'),
      k = '</form></div><div class=card>',
      i = sp.indexOf(k),
      n = S.spay.filter(M.spay.flt).length;
    const sc = `<div id=sbar style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:200px">ដើមគ្រា<span class=dpw><input id=sra type=date value="${SR.a}"><i>${SR.a ? dm(SR.a) : 'dd/mm/yyyy'}</i></span></label><label style="width:200px">ចុងគ្រា<span class=dpw><input id=srb type=date value="${SR.b}"><i>${SR.b ? dm(SR.b) : 'dd/mm/yyyy'}</i></span></label><button type=button class=b data-a=sfs style="height:39px;padding-top:0;padding-bottom:0">ស្វែងរក</button> <button type=button class="b o" data-a=sfc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button></div>${SR.a || SR.b ? `<p class=mu>កំពុងបង្ហាញ ${SR.a ? 'ពី ' + dm(SR.a) : ''} ${SR.b ? 'ដល់ ' + dm(SR.b) : ''} · រកឃើញ ${n} ដង</p>` : SF ? `<p class=mu>កំពុងបង្ហាញថ្ងៃ ${dm(SF)} · រកឃើញ ${n} ដង</p>` : ''}`;
    let bu = sec('buy').replace('<h3>', '<h3 style="font-size:25px">');
    {
      const k = '</form></div><div class=card>',
        i0 = bu.indexOf(k);
      if (i0 >= 0) {
        const fb = S.buy.filter(M.buy.flt),
          tt = sm(fb, (b) => usd(b.l * b.p, b));
        bu =
          bu.slice(0, i0 + k.length) +
          `<h3 style="font-size:25px">បង្ហាញប្រេងឥន្ធនៈ និង ហ្គាស</h3><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="flex:1 1 130px;min-width:130px">ស្វែងរក (បង្កាន់ដៃ ឬ អ្នកផ្គត់ផ្គង់)<input id=bfq autocomplete=off value="${esc(BF.q)}"></label><label style="width:150px">ឆ្នាំ<select id=bfy><option value="">ទាំងអស់</option>${[...new Set([...S.buy.map((b) => b.date.slice(0, 4)), td().slice(0, 4)])].sort().reverse().map((y) => `<option${BF.y == y ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label><label style="width:170px">ខែ<select id=bfm><option value="">ទាំងអស់</option>${['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'].map((n, i) => `<option value=${String(i + 1).padStart(2, '0')}${BF.m == String(i + 1).padStart(2, '0') ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label style="width:200px">ប្រភេទប្រេង<select id=bff><option value="">ទាំងអស់</option>${S.fuels.map((f) => `<option value="${esc(f.id)}"${BF.f == f.id ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label><button type=button class=b data-a=bfs style="height:39px;padding-top:0;padding-bottom:0">🔍 ស្វែងរក</button> <button type=button class="b o" data-a=bfc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button> </div><div class=xb data-pre=1 style="align-items:center;flex-wrap:wrap;gap:10px;margin:8px 0 12px"><div class="kp ks ib" style="margin:0"><div><small>សរុបតម្លៃទិញ</small><b>${USD(tt)}</b></div></div></div>` +
          bu.slice(i0 + k.length);
      }
    }
    TBL.sup = sec('sup', 'អ្នកផ្គត់ផ្គង់', 1);
    const rest = sp.slice(i + '</form>'.length),
      tp = sm(S.spay.filter(M.spay.flt), (q) => usd(q.amt, q)),
      td2 = sm(S.sup, sdebt),
      dAt = (cut, inc) => {
        const ok = (d) => (inc ? d <= cut : d < cut);
        return (
          sm(
            S.buy.filter((b) => b.st == 'ទទួលរួច' && ok(b.date)),
            (b) => usd(b.l * b.p, b),
          ) -
          sm(
            S.buy.filter((b) => ok(b.date)),
            (b) => usd(b.paid, b),
          ) -
          sm(
            S.spay.filter((q) => ok(q.date)),
            (q) => usd(q.amt, q),
          )
        );
      },
      per =
        (SR.a ? `<div><small>បំណុលដើមគ្រា (មុន ${dm(SR.a)})</small><b>${USD(cents(dAt(SR.a, 0)))}</b></div>` : '') +
        (SR.b ? `<div><small>បំណុលចុងគ្រា (ដល់ ${dm(SR.b)})</small><b>${USD(cents(dAt(SR.b, 1)))}</b></div>` : ''),
      isG = (b) => /ហ្គាស|gas/i.test((fu(b.fuel) || {}).name || ''),
      dC = (g) =>
        sm(
          S.buy.filter((b) => b.st == 'ទទួលរួច' && isG(b) == g),
          (b) => usd(b.l * b.p, b),
        ) -
        sm(
          S.buy.filter((b) => isG(b) == g),
          (b) => usd(b.paid, b),
        ) -
        sm(
          S.spay.filter((q) => (q.ft == 'ហ្គាស') == g),
          (q) => usd(q.amt, q),
        ),
      cat = `<div><small>បំណុលប្រេងរាវ (ម៉ាស៊ូត · សាំង 92 · សាំង 95)</small><b class="${cents(dC(0)) > 0 ? 'neg' : 'pos'}">${USD(cents(dC(0)))}</b></div><div><small>បំណុលហ្គាស</small><b class="${cents(dC(1)) > 0 ? 'neg' : 'pos'}">${USD(cents(dC(1)))}</b></div>`,
      kp = `<div class=kp><div><small>សរុបទឹកប្រាក់ដែលបានបង់${SR.a || SR.b ? ' (តាមគ្រា)' : SF ? ' (ថ្ងៃ ' + dm(SF) + ')' : ''}</small><b>${USD(tp)}</b></div><div><small>បំណុលនៅសល់</small><b class="${td2 > 0 ? 'neg' : 'pos'}">${USD(td2)}</b></div>${cat}${per}</div>`,
      k2 = '<div class=card>',
      j = rest.indexOf(k2);
    return (
      bu +
      sp.slice(0, i + '</form>'.length) +
      (j >= 0 ? rest.slice(0, j + k2.length) + kp + sc + rest.slice(j + k2.length) : rest) +
      MDL()
    );
  },
  prices() {
    const p = pl(RP.pm);
    return (
      `<div class=card><h3>តម្លៃលក់ និងតម្លៃទិញតាមប្រភេទប្រេង</h3>` +
      '<p class=mu>តម្លៃលក់/L កំណត់ដោយដៃ (កែបានគ្រប់ពេល)។ តម្លៃដើម/L = តម្លៃទិញសរុបនៃប្រេងដែលសល់ក្នុងស្តុក ÷ លីត្រដែលសល់ (ចាត់ទុកថាលក់ប្រេងចាស់មុន) យកពីការទិញក្នុងទំព័រ «ការទិញ និង ទូទាត់» តាមអត្រាប្តូរប្រាក់ពេលទិញ។</p>' +
      T(
        ['ប្រេង', 'តម្លៃលក់/L (៛)', 'តម្លៃដើម/L (៛)', 'តម្លៃដើម/L ($)', 'ចំណេញ/L'],
        S.fuels.map((f) => [
          f.name,
          { h: `<input type=number data-fid="${f.id}" data-k=price value="${f.price}">` },
          {
            h: lastBuy(f)
              ? `<b>${fmt(cst(f))}</b> <small class=mu>(គិតពីស្តុកសល់ ${fl(stk(f))} L)</small>`
              : `<input type=number data-fid="${f.id}" data-k=cost value="${f.cost}">`,
          },
          '$' + (cst(f) / FX()).toFixed(4),
          cl(f.price - cst(f)),
        ]),
      ) +
      '</div><div class=card><h3>ចំណេញដុលតាមប្រភេទប្រេង <small class=mu>(ខែ ' +
      esc(RP.gm || RP.pm) +
      ')</small></h3><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:200px">ស្វែងរកតាមខែ<input type=month id=gmin value="' +
      esc(RP.gm || RP.pm) +
      '"></label><label style="width:200px">ប្រភេទប្រេង<select id=gfin><option value="">ទាំងអស់</option>' +
      S.fuels
        .map((f) => `<option value="${esc(f.id)}" ${RP.gf == f.id ? 'selected' : ''}>${esc(f.name)}</option>`)
        .join('') +
      '</select></label><button type=button class=b data-a=gms style="height:39px;padding-top:0;padding-bottom:0">ស្វែងរក</button></div>' +
      (() => {
        const q = pl(RP.gm || RP.pm),
          rw = S.fuels
            .filter((f) => !RP.gf || f.id == RP.gf)
            .map((f) => {
              const s = q.s.filter((x) => x.fuel == f.id),
                l = sm(s, (x) => x.l),
                rv = sm(s, (x) => x.l * x.p),
                cost = fifo(f).cogs,
                cg = sm(s, (x) => cost.get(x.id) || 0);
              return { f, l, rv, cg, gp: rv - cg };
            }),
          t = rw.reduce((a, r) => ({ l: a.l + r.l, rv: a.rv + r.rv, cg: a.cg + r.cg, gp: a.gp + r.gp }), {
            l: 0,
            rv: 0,
            cg: 0,
            gp: 0,
          }),
          // ចំណេញក្រោយដកចំណាយ = ចំណេញដុល + ចំណូលផ្សេង − ចំណាយ (ដូចចំណេញសុទ្ធក្នុងរបាយការណ៍)
          net = t.gp + q.oi - q.ex,
          pc = (g, r) => (r > 0 ? Math.round((g / r) * 1000) / 10 + '%' : '—');
        return T(
          ['ប្រេង', 'លីត្រលក់', 'ចំណូលលក់', 'ថ្លៃដើម', 'ចំណេញដុល', 'ចំណេញដុល/L', 'ភាគរយ'],
          [
            ...rw.map((r) => [
              r.f.name,
              fl(r.l),
              R(r.rv),
              R(r.cg),
              cl(r.gp),
              r.l > 0 ? cl(r.gp / r.l) : '—',
              pc(r.gp, r.rv),
            ]),
            [
              { h: '<b>សរុប</b>' },
              { h: '<b>' + fl(t.l) + '</b>' },
              { h: '<b>' + R(t.rv) + '</b>' },
              { h: '<b>' + R(t.cg) + '</b>' },
              { h: '<b>' + cl(t.gp).h + '</b>' },
              t.l > 0 ? cl(t.gp / t.l) : '—',
              pc(t.gp, t.rv),
            ],
          ].concat(
            RP.gf
              ? []
              : [
                  ['ចំណូលផ្សេង (ខែនេះ)', '', '', '', cl(q.oi), '', ''],
                  ['ចំណាយប្រតិបត្តិការ (ខែនេះ)', '', '', '', cl(-q.ex), '', ''],
                  [
                    { h: '<b>ចំណេញក្រោយដកចំណាយ</b>' },
                    '',
                    '',
                    '',
                    { h: '<b>' + cl(net).h + '</b>' },
                    '',
                    pc(net, t.rv),
                  ],
                  [
                    { h: '<b>ចំណេញក្រោយដកចំណាយ ($)</b> <small class=mu>(អត្រា ' + fmt(FX()) + ')</small>' },
                    '',
                    '',
                    '',
                    {
                      h: `<b class="${net < 0 ? 'neg' : 'pos'}">${net < 0 ? '-' : ''}${USD(cents(Math.abs(net) / FX()))}</b>`,
                    },
                    '',
                    '',
                  ],
                ],
          ),
        );
      })() +
      '<p class=mu>ចំណេញដុល = ចំណូលលក់ − ថ្លៃដើមប្រេងដែលលក់ (គិតតាមលំដាប់ប្រេងចូលមុន លក់មុន)។ ចំណាយប្រតិបត្តិការយកពីទំព័រ «ចំណាយ និងចំណូលផ្សេង» (ប្រភេទ «ចំណាយ») ក្នុងខែដដែល ហើយមិនបំបែកតាមប្រភេទប្រេងទេ។ ចំណូលផ្សេង (ប្រភេទ «ចំណូលផ្សេង») ក្នុងខែដដែលត្រូវបូកចូល។ ចំណេញក្រោយដកចំណាយ = ចំណេញដុល + ចំណូលផ្សេង − ចំណាយ។</p></div>'
    );
  },
  cus: () => {
    const cmodal = () =>
        CM || (EDIT && EDIT.c == 'cus')
          ? `<div class=ovl id=cm><div class=dlg><h3>${EDIT && EDIT.c == 'cus' ? 'កែព័ត៌មានអតិថិជន' : 'បង្កើតអតិថិជនថ្មី'}</h3>${CMF()}<p><button type=button class="b o" data-a=cmx>បោះបង់</button></p></div></div>`
          : '',
      dbtCard = () => {
        const cm = Object.fromEntries(S.cus.map((c) => [c.id, c])),
          // អតិថិជនដែលសងអស់ហើយ (ជំពាក់ = 0) មិនបង្ហាញ។ គណនាម្តងក្នុងមួយនាក់ ព្រោះ cbal ឆ្លងកាត់ការលក់ទាំងអស់
          owed = new Map(),
          hasDebt = (id) => (owed.has(id) || owed.set(id, Math.round(cbal(cm[id])) != 0), owed.get(id)),
          al = S.sales
            .map((s, i) => ({ s, i }))
            .filter(
              ({ s }) =>
                s.pay == 'debt' &&
                cm[s.cus] &&
                hasDebt(s.cus) &&
                M.cus.flt(cm[s.cus]) &&
                (!CF.d || s.date == CF.d) &&
                (!DHM || s.date.startsWith(DHM)) &&
                (!DH || cm[s.cus].name.toLowerCase().includes(DH.toLowerCase())),
            )
            .sort((a, b) => (a.s.date < b.s.date ? 1 : a.s.date > b.s.date ? -1 : b.i - a.i)),
          tot = sm(al, ({ s }) => s.l * s.p),
          // នៅសល់ = ផ្នែកនៃការលក់ដែលបង្ហាញខាងលើ ដែលអតិថិជននៅមិនទាន់សង (ក្រោយកាត់ការសងតាម FIFO)
          // គិតលើជួរតែមួយនឹង «ជំពាក់សរុប» ដូច្នេះច្រោះតាមខែក៏លេខទាំងពីរស្របគ្នា
          bt = sm(al, ({ s }) => debtLeft().get(s.id) ?? s.l * s.p),
          rows = al.map(({ s }) => {
            const c = cm[s.cus];
            return [
              dm(s.date),
              c.name,
              c.tel || '',
              s.type == 'ដុំ' ? 'លក់ដុំ' : 'លក់រាយ',
              fu(s.fuel).name,
              fl(s.l),
              fmt(s.p),
              R(s.l * s.p),
            ];
          });
        return `<div class=card><h3>ប្រវត្តិជំពាក់តាមថ្ងៃ (កត់ត្រាម្តងមួយៗ ទោះថ្ងៃតែមួយ)</h3><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:260px">ស្វែងរកតាមឈ្មោះអតិថិជន<select id=dhq><option value="">ទាំងអស់ (គ្រប់អតិថិជន)</option>${S.cus.map((c) => `<option value="${esc(c.name)}"${c.name == DH ? ' selected' : ''}>${esc(c.name)}${c.tel ? ' · ' + esc(c.tel) : ''}</option>`).join('')}</select></label><label style="width:170px">ស្វែងរកតាមខែ<input id=dhm type=month value="${DHM}"></label><button type=button class=b data-a=dhs style="height:39px;padding-top:0;padding-bottom:0">ស្វែងរក</button><button type=button class="b o" data-a=dhc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button><button type=button class=b data-a=cmo style="height:39px;padding-top:0;padding-bottom:0">＋ បង្កើតអតិថិជនថ្មី</button>${DH || DHM ? `<span class=mu>រកឃើញ ${al.length} ជួរ</span>` : ''}</div>${rows.length ? T(['ថ្ងៃ', 'អតិថិជន', 'ទូរស័ព្ទ', 'ប្រភេទ', 'ប្រេង', 'លីត្រ', 'តម្លៃ/L (៛)', 'ជំពាក់'], rows) + `<p style="margin:10px 0 0;font-size:17px"><b>ទឹកប្រាក់ជំពាក់សរុប ៖ ${R(tot)}</b> · <b>ទឹកប្រាក់ជំពាក់ដែលនៅសល់ ៖ ${dc(bt).h}</b> <span class=mu>(${al.length} ជួរ)</span></p>` : '<span class=mu>គ្មានការលក់ជំពាក់ត្រូវនឹងការស្វែងរក</span>'}</div>`;
      };
    return (
      dbtCard() +
      sec('cpay', 'ទូទាត់ប្រាក់សងពីអតិថិជន')
        .replace(
          '</form></div><div class=card>',
          '</form><hr style="border:0;border-top:1px solid var(--bd,#ddd);margin:14px 0">',
        )
        .replace(
          '<form data-c="cpay"><div class=g>',
          '<form data-c="cpay" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap"><div class=g style="flex:1 1 420px;margin:0">',
        ) +
      ((TBL.cus = sec('cus', 'អតិថិជន', 1)), '') +
      MDL()
    );
  },
  exp: () => {
    let e = sec('exp');
    const k = '</form></div><div class=card>',
      i = e.indexOf(k);
    if (i < 0) return e;
    const n = S.exp.filter(M.exp.flt).length;
    return (
      e.slice(0, i + k.length) +
      `<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin:10px 0"><label style="width:170px">ស្វែងរកប្រចាំខែ<input id=emi type=month value="${EM}"></label><button type=button class=b data-a=ems style="height:39px;padding-top:0;padding-bottom:0">🔍 ស្វែងរក</button> <button type=button class="b o" data-a=emc style="height:39px;padding-top:0;padding-bottom:0">សម្អាត</button></div>${EM ? `<p class=mu>កំពុងបង្ហាញខែ ${EM.slice(5)}/${EM.slice(0, 4)} · រកឃើញ ${n} ដង</p>` : ''}` +
      e.slice(i + k.length)
    );
  },
  users() {
    const cols = PG.filter((p) => !['pw', 'help', 'users', 'bak', 'set'].includes(p[0]));
    return (
      sec('users') +
      `<div class=card><h3>កំណត់សិទ្ធិតាមអ្នកប្រើនីមួយៗ</h3><p class=mu>ធីកទំព័រដែលបុគ្គលិកម្នាក់ៗអាចចូលប្រើ។ ពេលបង្កើតគណនីថ្មី សិទ្ធិចាប់ផ្តើមតាមតួនាទី ហើយអ្នកអាចកែបន្ថែមនៅទីនេះ។ ម្ចាស់មានសិទ្ធិគ្រប់យ៉ាង ហើយទំព័រ «បុគ្គលិក និងសិទ្ធិ» និង «ការបម្រុងទុកទិន្នន័យ» សម្រាប់ម្ចាស់ប៉ុណ្ណោះ។</p>` +
      T(
        ['អ្នកប្រើ', 'តួនាទី', ...cols.map((p) => p[2])],
        S.users.map((u) => [
          u.name,
          u.role,
          ...cols.map((p) =>
            u.role == OWN
              ? '✔'
              : {
                  h: `<input type=checkbox style='width:auto;min-width:0' data-perm='${u.id}:${p[0]}' ${(u.pg || PERM[u.role] || []).includes(p[0]) ? 'checked' : ''}>`,
                },
          ),
        ]),
      ) +
      `</div>` +
      `<div class=card><h3>សិទ្ធិតាមតួនាទី</h3>` +
      T(
        ['តួនាទី', 'ទំព័រដែលអាចប្រើ'],
        Object.entries(PERM).map(([r, v]) => [
          r,
          v
            .map((x) => (PG.find((p) => p[0] == x) || [])[2])
            .filter(Boolean)
            .join(', '),
        ]),
      ) +
      `<p class=mu>ម្ចាស់ជាអ្នកបង្កើតគណនី និងកំណត់ពាក្យសម្ងាត់ថ្មីបាននៅទំព័រ «ប្តូរពាក្យសម្ងាត់»។ ប្រព័ន្ធចាក់សោស្វ័យប្រវត្តិបន្ទាប់ពី ១៥ នាទីមិនប្រើ។</p></div><div class=card><h3>ប្រវត្តិសកម្មភាព</h3>` +
      (S.logs.length
        ? T(
            ['ពេលវេលា', 'អ្នកប្រើ', 'សកម្មភាព'],
            S.logs.map((l) => [l.t, l.u, l.a]),
            '',
            300,
          )
        : '<span class=mu>មិនទាន់មានសកម្មភាព</span>') +
      '</div>'
    );
  },
  rep() {
    const p = RP.m == 'd' ? RP.d : RP.d.slice(0, 7),
      r = pl(p),
      sh = S.meters.filter((x) => x.date.startsWith(p)),
      pb = S.buy.filter((x) => x.date.startsWith(p) && x.st == 'ទទួលរួច');
    return `<div class=card><div class=g><label>រយៈពេល<select data-rp=m><option value=d ${RP.m == 'd' ? 'selected' : ''}>តាមថ្ងៃ</option><option value=m ${RP.m == 'm' ? 'selected' : ''}>តាមខែ</option></select></label><label>កាលបរិច្ឆេទ<input type=date data-rp=d value="${RP.d}"></label></div></div>
 <div class=kp><div><small>ការលក់</small><b>${R(r.rev)}</b></div><div><small>លីត្រលក់</small><b>${fl(r.l)} L</b></div><div><small>ចំណាយ</small><b>${R(r.ex)}</b></div><div><small>ចំណូលផ្សេង</small><b>${R(r.oi)}</b></div><div><small>ចំណេញសុទ្ធ</small><b class="${r.net < 0 ? 'neg' : 'pos'}">${R(r.net)}</b></div></div>
 <div class=card><h3>ការលក់តាមប្រេង</h3>${T(
   ['ប្រេង', 'លីត្រ', 'ទឹកប្រាក់'],
   S.fuels.map((f) => {
     const s = r.s.filter((x) => x.fuel == f.id);
     return [f.name, fl(sm(s, (x) => x.l)), R(sm(s, (x) => x.l * x.p))];
   }),
 )}<h3 style="margin-top:12px">តាមវិធីបង់ប្រាក់</h3>${T(
   ['វិធី', 'ទឹកប្រាក់'],
   PM.map((m) => [
     m[1],
     R(
       sm(
         r.s.filter((x) => x.pay == m[0]),
         (x) => x.l * x.p,
       ),
     ),
   ]),
 )}</div>
 <div class=card><h3>ការបិទវេន</h3>${
   sh.length
     ? T(
         ['ថ្ងៃ', 'វេន', 'ម៉ាស៊ីន', 'លីត្រ', 'លម្អៀងសាច់ប្រាក់'],
         sh.map((x) => [
           dm(x.date),
           x.shift,
           x.pump == 4 ? 'ហ្គាស' : x.pump,
           fl(x.e - x.o),
           grpCell(x, shiftDev(x)),
         ]),
       )
     : '<span class=mu>គ្មានការបិទវេន</span>'
 }</div>
 <div class=card><h3>ការទិញចូល និងបំណុល</h3>បានទិញ <b>${USD(sm(pb, (b) => usd(b.l * b.p, b)))}</b> (${fl(sm(pb, (b) => b.l))} L) · បំណុលអតិថិជន <b>${R(sm(S.cus, cbal))}</b> · បំណុលអ្នកផ្គត់ផ្គង់ <b>${USD(sm(S.sup, sdebt))}</b></div>
 <div class=card><h3>ស្តុកបច្ចុប្បន្ន</h3>${T(
   ['ប្រេង', 'សល់ (L)'],
   S.fuels.map((f) => [f.name, fl(stk(f))]),
 )}</div>`;
  },
  help() {
    const li = (t) => `<li style="margin:4px 0">${t}</li>`,
      parts = HELP.filter((h) => ok(h[0]));
    return (
      `<div class=card><h3>ចាប់ផ្តើមប្រើ</h3><ol class=mu style="line-height:1.7;margin:0;padding-left:22px">` +
      [
        'ចូលដោយឈ្មោះ និងពាក្យសម្ងាត់ដែលម្ចាស់ឲ្យ។ ម៉ឺនុយខាងឆ្វេងបង្ហាញតែទំព័រដែលអ្នកមានសិទ្ធិ។',
        'ជ្រើសទំព័រពីម៉ឺនុយ កត់ទិន្នន័យ ហើយចុច «រក្សាទុក» ។ ទិន្នន័យទៅ server ភ្លាម ហើយឧបករណ៍ផ្សេងឃើញក្នុងប្រហែល ១៥ វិនាទី។',
        'ការលុប (×) មានប្រអប់សួរបញ្ជាក់ជាមុន ហើយលុបរួចមិនអាចត្រឡប់វិញបានទេ។ ការកែ និងលុបត្រូវកត់ក្នុងប្រវត្តិ។',
        'បើទំព័រមិនប្រែតាមការកែថ្មី ឬមើលទៅចម្លែក សូមចុច F5 ដើម្បីផ្ទុកឡើងវិញ។',
        'ពេលរួចការងារ ចុច «ចាកចេញ»។ បើបើកតាម icon លើ Desktop ការបិទ browser នឹងបិទប្រព័ន្ធដោយស្វ័យប្រវត្តិ។',
      ]
        .map(li)
        .join('') +
      `</ol></div>` +
      parts
        .map(
          (h, i) =>
            `<div class=card><details${i == 0 ? ' open' : ''}><summary><b>${(PG.find((p) => p[0] == h[0]) || [])[1] || ''} ${h[1]}</b></summary><ul class=mu style="line-height:1.7;margin:8px 0 0;padding-left:22px">${h.slice(2).map(li).join('')}</ul></details></div>`,
        )
        .join('')
    );
  },
  pw() {
    const own = cu().role == 'ម្ចាស់';
    return `<div class=card><h3>ប្តូរពាក្យសម្ងាត់</h3><form data-pw><div class=g>${own ? `<label>គណនីដែលត្រូវប្តូរ<select name=t>${S.users.map((u) => `<option value="${u.id}" ${u.id == cu().id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>` : ''}<label>ពាក្យសម្ងាត់របស់អ្នកឥឡូវ<input name=o type=password autocomplete=current-password></label><label>ពាក្យសម្ងាត់ថ្មី (≥៨តួ)<input name=n type=password autocomplete=new-password></label></div><button class=b>រក្សាទុក</button></form></div>`;
  },
  fx() {
    const f = FX();
    return `<div class=card><h3>អត្រាប្តូរប្រាក់ ($ ↔ ៛)</h3><div class=g><label>១ ដុល្លា ស្មើ (៛)<input id=fxin inputmode=numeric autocomplete=off value="${f}"></label></div><div style="margin:10px 0"><button type=button class=b data-a=fxs>រក្សាទុក</button></div><p class=mu>អត្រាបច្ចុប្បន្ន៖ <b>១ $ = ${fmt(f)} ៛</b></p><p class=mu>អត្រាថ្មីប្រើជាមួយការទិញ និងការបង់បំណុលថ្មី។ កំណត់ត្រាចាស់រក្សាអត្រាដែលបានកត់ទុក ហើយសរុបជា $ ក៏គណនាតាមអត្រារបស់កំណត់ត្រានីមួយៗដែរ។</p></div>`;
  },
  set() {
    // ប្លុកតែមួយ មានប៊ូតុងរក្សាទុកតែមួយ
    return `<div class=card><h3>ការកំណត់</h3><div class=g><label>ឈ្មោះដេប៉ូ<input id=dpname maxlength=60 autocomplete=off value="${esc(DEPOT.name)}"></label><label>បន្ទាត់ទីពីរ (ទីតាំង — ទុកទទេក៏បាន)<input id=dpsub maxlength=60 autocomplete=off value="${esc(DEPOT.sub)}"></label><label>ភាសា / Language<select id=lgsel><option value=km ${DEPOT.lang != 'en' ? 'selected' : ''}>ខ្មែរ</option><option value=en ${DEPOT.lang == 'en' ? 'selected' : ''}>English</option></select></label><label>រូបរាង (ថ្ងៃ / យប់)<select id=thsel>${[['auto', 'តាមឧបករណ៍'], ['light', '☀️ ថ្ងៃ'], ['dark', '🌙 យប់'], ['time', '🕒 ស្វ័យប្រវត្តិតាមម៉ោង (យប់ ១៨:០០–០៦:០០)']].map((o) => `<option value=${o[0]} ${THEME == o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label></div><div style="margin:10px 0"><button type=button class=b data-a=setsave>រក្សាទុក</button></div><p class=mu>ឈ្មោះដេប៉ូបង្ហាញលើទំព័រចូលប្រើ ម៉ឺនុយ ចំណងជើង browser និងឯកសារ PDF / បោះពុម្ព។ ភាសាប្រព័ន្ធ (ខ្មែរ / English) ប្រើដូចគ្នាសម្រាប់អ្នកប្រើទាំងអស់ ហើយទិន្នន័យដែលអ្នកវាយ (ឈ្មោះ ចំណាំ ។ល។) មិនត្រូវបានបកទេ។</p><p class=mu>រូបរាងប្រើតែលើកុំព្យូទ័រ ឬទូរស័ព្ទនេះប៉ុណ្ណោះ (អ្នកប្រើផ្សេងអាចជ្រើសខុសគ្នាបាន)។ ប៊ូតុង ☀️/🌙 នៅរបារខាងលើប្តូរលឿនរវាងថ្ងៃ និងយប់។</p></div>`;
  },
  bak() {
    return `<div class=card><h3>បម្រុងទុក និងស្ដារទិន្នន័យ</h3><p class=mu>ទិន្នន័យរក្សាទុកក្នុង Database SQLite លើ server (ឯកសារ <b>data/depot.db</b>)។ server ក៏បម្រុងទុកស្វ័យប្រវត្តិមួយឯកសារក្នុងមួយថ្ងៃ ទៅថត <b>data/backups</b> (រក្សា ៣០ ថ្ងៃចុងក្រោយ)។</p><p><a class=b href="/api/backup/db" download>⬇ ទាញយកឯកសារ Database (depot.db)</a></p><h3 style="margin-top:16px">ស្ដារពីឯកសារ Database (.db)</h3><p class=mu>ជ្រើសឯកសារ .db ដែលបានទាញយកពីខាងលើ ឬក្នុង <b>data/backups</b>។ វាជំនួសទិន្នន័យ និងគណនីទាំងអស់ ហើយត្រូវចូលប្រើឡើងវិញ។ មុនជំនួស server ទុកច្បាប់បច្ចុប្បន្នក្នុង <b>data/backups</b> (ឈ្មោះផ្តើមដោយ before-)។</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input id=dbf type=file accept=".db,application/octet-stream" style="max-width:360px"><button class="b o" data-a=rdb>ស្ដារពីឯកសារ .db</button></div><h3 style="margin-top:16px">ចម្លង/ស្ដារជាអត្ថបទ</h3><p class=mu>«ចម្លងអត្ថបទ» យកទិន្នន័យអាជីវកម្ម (មិនរួមគណនី) ជា JSON។ «ស្ដារពីអត្ថបទ» ជំនួសទិន្នន័យអាជីវកម្មទាំងអស់ ហើយអាចប្រើអត្ថបទបម្រុងទុកពីប្រព័ន្ធចាស់ក្នុង browser បាន។ មុនជំនួស server ទុកច្បាប់ចាស់ក្នុង <b>data/backups</b> (ឈ្មោះផ្តើមដោយ before-)។</p><textarea id=bk rows=7></textarea><br><button class=b data-a=exp>ចម្លងអត្ថបទ</button><button class="b o" data-a=imp>ស្ដារពីអត្ថបទ</button></div>`;
  },
};
