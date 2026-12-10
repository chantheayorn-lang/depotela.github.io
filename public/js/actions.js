const ask = (ti, tx, yes, ok, html) => {
  const o = document.createElement('div');
  o.id = 'mb';
  o.innerHTML =
    '<div role=dialog><h4></h4><p></p><div class=r><button type=button class="b o" data-n>បោះបង់</button><button type=button class=dn data-y></button></div></div>';
  o.querySelector('h4').textContent = ti;
  o.querySelector('p').textContent = tx;
  if (html) o.querySelector('p').insertAdjacentHTML('beforeend', html); // html ត្រូវបានបង្កើតពី esc() ប៉ុណ្ណោះ
  o.querySelector('[data-y]').textContent = yes;
  const x = () => {
      o.remove();
      document.removeEventListener('keydown', k);
    },
    k = (e) => {
      if (e.key == 'Escape') x();
    };
  o.querySelector('[data-n]').onclick = x;
  o.querySelector('[data-y]').onclick = () => {
    x();
    ok();
  };
  o.onclick = (e) => {
    if (e.target == o) x();
  };
  document.addEventListener('keydown', k);
  document.body.appendChild(o);
  o.querySelector('[data-n]').focus();
};
const info = (ok, tx) => {
  const o = document.createElement('div');
  o.id = 'mb';
  o.innerHTML =
    '<div role=alertdialog style="text-align:center"><div class=ic style="font-size:40px"></div><h4></h4><p></p><div class=r style="justify-content:center"><button type=button class=b data-y>យល់ព្រម</button></div></div>';
  o.querySelector('.ic').textContent = ok ? '✅' : '⚠️';
  o.querySelector('h4').textContent = ok ? 'ជោគជ័យ' : 'មិនអាចរក្សាទុកបាន';
  o.querySelector('h4').style.color = ok ? 'var(--gn,#2e7d32)' : 'var(--rd)';
  o.querySelector('p').textContent = tx;
  let t;
  const x = () => {
      clearTimeout(t);
      o.remove();
      document.removeEventListener('keydown', k);
    },
    k = (e) => {
      if (e.key == 'Escape' || e.key == 'Enter') x();
    };
  o.querySelector('[data-y]').onclick = x;
  o.onclick = (e) => {
    if (e.target == o) x();
  };
  document.addEventListener('keydown', k);
  document.querySelectorAll('#mb').forEach((m) => m.remove());
  document.body.appendChild(o);
  if (ok) t = setTimeout(x, 1500);
  else o.querySelector('[data-y]').focus();
};
let rs = 0;
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.a == 'out') {
    api('POST', 'logout')
      .catch(() => {})
      .then(() => {
        ME = null;
        S = DEF();
        SNAP = {};
        render();
      });
    return;
  }
  if (d.tog) {
    const u = S.users.find((x) => x.id == d.tog);
    userOp(api('PATCH', 'users/' + d.tog, { on: u.on == 'សកម្ម' ? 'ផ្អាក' : 'សកម្ម' }));
    return;
  }
  if (d.p) {
    P = d.p;
    EDIT = null;
    CM = false;
    return render();
  }
  if (d.edit) {
    const [c, i] = d.edit.split(':');
    EDIT = { c, id: i };
    render();
    const fm = document.querySelector('form[data-c="' + c + '"]');
    if (fm) fm.scrollIntoView({ block: 'center' });
    return;
  }
  if (d.a == 'canc') {
    EDIT = null;
    CM = false;
    return render();
  }
  if (d.a == 'smo') {
    CM = 'sup';
    EDIT = null;
    if (!document.getElementById('cm')) {
      document.getElementById('app').insertAdjacentHTML('beforeend', MDL());
      enhDates(document.getElementById('cm'));
    }
    const n = document.querySelector('#cm input[name=name]');
    if (n) n.focus();
    return;
  }
  if (d.a == 'cmo') {
    CM = 'cus';
    EDIT = null;
    render();
    const n = document.querySelector('#cm input[name=name]');
    if (n) n.focus();
    return;
  }
  if (d.a == 'cmx') {
    const w = EDIT && (EDIT.c == 'cus' || EDIT.c == 'sup');
    CM = false;
    EDIT = null;
    if (w || P == 'cus') return render();
    const e = document.getElementById('cm');
    if (e) e.remove();
    return;
  }
  if (d.a == 'ajs') {
    AJ = { m: $('#ajm').value, f: $('#ajf').value, q: $('#ajq').value.trim() };
    return render();
  }
  if (d.a == 'ajc') {
    AJ = { m: '', f: '', q: '' };
    return render();
  }
  if (d.a == 'ems') {
    EM = document.getElementById('emi').value;
    return render();
  }
  if (d.a == 'emc') {
    EM = '';
    return render();
  }
  if (d.a == 'bfs') {
    BF = bfRead();
    return render();
  }
  if (d.a == 'bfc') {
    BF = { q: '', y: '', m: '', f: '' };
    return render();
  }
  if (d.a == 'sfs') {
    const a = document.getElementById('sra'),
      b = document.getElementById('srb'),
      e = document.querySelector('form[data-c=spay] input[name=date]');
    if (a && b && (a.value || b.value)) {
      SR = { a: a.value, b: b.value };
      SF = '';
    } else {
      SR = { a: '', b: '' };
      SF = e ? md(e.value) : '';
    }
    return render();
  }
  if (d.a == 'gms') {
    const e = document.getElementById('gmin');
    if (!e || !e.value) return toast('សូមជ្រើសខែ');
    RP.gm = e.value;
    const g = document.getElementById('gfin');
    RP.gf = g ? g.value : '';
    return render();
  }
  if (d.a == 'dhs') {
    const e = document.getElementById('dhq');
    DH = e ? e.value.trim() : '';
    const m = document.getElementById('dhm');
    DHM = m ? m.value : '';
    return render();
  }
  if (d.a == 'dhc') {
    DH = '';
    DHM = '';
    return render();
  }
  if (d.a == 'dns') {
    DN = {
      m: document.getElementById('dnm').value,
      d: document.getElementById('dnd').value,
      f: document.getElementById('dnf').value,
    };
    return render();
  }
  if (d.a == 'dnc') {
    DN = { m: '', d: '', f: '' };
    return render();
  }
  if (d.a == 'sms') {
    SM = document.getElementById('smin').value;
    SFU = document.getElementById('sfin').value;
    ST = document.getElementById('stin').value;
    SCU = document.getElementById('scin').value;
    SD = document.getElementById('sdin').value;
    SA = 1;
    return render();
  }
  if (d.a == 'smc') {
    SM = '';
    SFU = '';
    ST = '';
    SD = '';
    SCU = '';
    SA = 0;
    return render();
  }
  if (d.a == 'fxs') {
    const e = document.getElementById('fxin'),
      v = Math.round(PN(e && e.value) || 0);
    if (!(v >= 1000 && v <= 100000)) return toast('អត្រាត្រូវនៅចន្លោះ ១០០០ ដល់ ១០០,០០០');
    S.fx = v;
    if (typeof api == 'function') {
      api('POST', 'fx', { fx: v })
        .then(() => {
          toast('បានរក្សាទុកអត្រា ✓');
          render();
        })
        .catch((x) => toast(x.message));
    } else {
      save();
      toast('បានរក្សាទុកអត្រា ✓');
      render();
    }
    return;
  }
  if (d.a == 'thq') {
    setTheme(themeIsDark() ? 'light' : 'dark'); // ប៊ូតុងលឿន៖ ជ្រើសថ្ងៃ ឬយប់ជាក់លាក់
    return render();
  }
  if (d.a == 'setsave') {
    // ប្លុកតែមួយ៖ រូបរាង (ក្នុង browser) + ឈ្មោះដេប៉ូ + ភាសា (server) រក្សាទុកព្រមគ្នា
    setTheme($('#thsel').value);
    const lang = $('#lgsel').value;
    api('POST', 'depot', { name: $('#dpname').value, sub: $('#dpsub').value })
      .then((r) => (lang != r.depot.lang ? api('POST', 'lang', { lang }) : r))
      .then((r) => {
        setDepot(r.depot);
        render();
        toast('បានរក្សាទុកការកំណត់ ✓');
      })
      .catch((x) => {
        render(); // រូបរាងបានប្តូររួច បង្ហាញឡើងវិញ ហើយប្រាប់មូលហេតុដែលមិនបានរក្សាទុក
        toast(x.message);
      });
    return;
  }
  if (d.a == 'sfc') {
    SF = '';
    SR = { a: '', b: '' };
    return render();
  }
  if (d.a == 'cfclr') {
    CF = { q: '', d: '', o: 0 };
    return render();
  }
  if (d.x) {
    XT.run(d.x);
    return;
  }
  if (d.del) {
    const [c, i] = d.del.split(':');
    ask('បញ្ជាក់ការលុប', 'តើអ្នកពិតជាចង់លុបកំណត់ត្រានេះមែនទេ? (' + M[c].t + ') ការលុបមិនអាចត្រឡប់វិញបានទេ។', 'លុប', () => {
      if (c == 'users') {
        userOp(api('DELETE', 'users/' + i));
        return;
      }
      EDIT = null;
      S[c] = S[c].filter((x) => x.id != i);
      save().then((err) => toast(err || 'បានលុប ✓'));
      render();
    }, delWarn(c, i));
    return;
  }
  if (d.recv) {
    const b = S.buy.find((x) => x.id == d.recv);
    b.st = 'ទទួលរួច';
    if (b.date > td()) b.date = td(); // ទទួលទំនិញពិតប្រាកដថ្ងៃនេះ (ថ្ងៃអនាគតមិនអនុញ្ញាតទេ)
    save().then((err) => toast(err || 'បានបន្ថែមចូលស្តុក ✓'));
    return render();
  }
  if (d.a == 'exp') {
    api('GET', 'export')
      .then((j) => {
        const x = $('#bk');
        x.value = JSON.stringify(j);
        x.select();
        try {
          navigator.clipboard.writeText(x.value).catch(() => {});
        } catch (e) {}
        toast('បានចម្លង ✓');
      })
      .catch((e) => toast(e.message));
    return;
  }
  if (d.a == 'rdb') {
    const f = $('#dbf').files[0];
    if (!f) return toast('សូមជ្រើសឯកសារ .db ជាមុន');
    if (!armed(t, 'ចុចម្តងទៀតដើម្បីជំនួសទិន្នន័យទាំងអស់')) return;
    api('POST', 'restore-db', f)
      .then(() => {
        toast('បានស្ដារ ✓ សូមចូលប្រើឡើងវិញ');
        NOLOGIN ? location.reload() : ((ME = null), (S = DEF()), (SETUP = false), render());
      })
      .catch((e) => toast(e.message));
    return;
  }
  if (d.a == 'imp') {
    let o;
    try {
      o = JSON.parse($('#bk').value);
    } catch (e) {
      return toast('អត្ថបទមិនត្រឹមត្រូវ');
    }
    if (!armed(t, 'ចុចម្តងទៀតដើម្បីជំនួសទិន្នន័យទាំងអស់')) return;
    api('POST', 'import', o)
      .then(async (r) => {
        toast('បានស្ដារ ✓ (រំលង ' + r.skipped + ' ជួរមិនត្រឹមត្រូវ)');
        if (r.relogin) {
          if (NOLOGIN) {
            location.reload();
            return;
          }
          ME = null;
          S = DEF();
          SETUP = false;
        } else await load();
        render();
      })
      .catch((e) => toast(e.message));
    return;
  }
});
