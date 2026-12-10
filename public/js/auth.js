function login() {
  const w = BOOTERR ? `<p class=neg role=alert>${esc(BOOTERR)}</p>` : '';
  const ok = LGMSG ? `<p class="pos lgm" role=status>${esc(LGMSG)}</p>` : '';
  LGMSG = '';
  // ស្តង់ដារ៖ label ភ្ជាប់ for/id · autocomplete + autocapitalize សម្រាប់ password manager និងទូរស័ព្ទ · novalidate (សារកំហុសជាខ្មែរ ក្នុងទំព័រ)
  // method=post ដើម្បីកុំឲ្យពាក្យសម្ងាត់ទៅក្នុង URL បើ JavaScript មិនដំណើរការ · សារកំហុស role=alert សម្រាប់ screen reader
  // ទម្រង់ពីរដាច់ពីគ្នា៖ ចូលប្រើ (ឈ្មោះ + ពាក្យសម្ងាត់) និង បង្កើតគណនីថ្មី (ឈ្មោះបុគ្គលិក + ឈ្មោះចូលប្រើ + ពាក្យសម្ងាត់ពីរដង)
  const NEWPW = 'new-password';
  const uf = (id, name, label, ac) =>
    `<div class=fld><label for=${id}>${label}</label><input id=${id} name=${name} autocomplete=${ac} autocapitalize=off autocorrect=off spellcheck=false maxlength=40 required></div>`;
  const pf = (id, name, label, ac) =>
    `<div class=fld><label for=${id}>${label}</label><div class=pw><input id=${id} name=${name} type=password autocomplete=${ac} maxlength=200 required><button type=button class=pwt data-pwt aria-controls=${id} aria-pressed=false aria-label="បង្ហាញពាក្យសម្ងាត់" title="បង្ហាញពាក្យសម្ងាត់">👁</button></div></div>`;
  const err = '<p class="neg lge" id=lge role=alert hidden></p>';
  let form;
  if (SETUP) {
    form =
      `<p class=mu>បង្កើតគណនីម្ចាស់ដំបូង</p><form data-login method=post novalidate aria-labelledby=lgh><div class=g style="grid-template-columns:1fr">` +
      uf('lgu', 'username', 'ឈ្មោះចូលប្រើ', 'username') +
      pf('lgp', 'password', 'ពាក្យសម្ងាត់ (យ៉ាងតិច ៨តួ)', NEWPW) +
      `</div>${err}<div class=lgb><button class=b>បង្កើតគណនីម្ចាស់</button></div></form>`;
  } else if (REG) {
    form =
      `<p class=mu>បង្កើតគណនីថ្មី (ម្ចាស់ត្រូវអនុម័តមុនចូលប្រើ)</p><form data-register method=post novalidate aria-labelledby=lgh><div class=g style="grid-template-columns:1fr">` +
      `<div class=fld><label for=rgn>ឈ្មោះបុគ្គលិក (មិនបំពេញក៏បាន)</label><input id=rgn name=fullname autocomplete=name maxlength=60></div>` +
      uf('lgu', 'username', 'ឈ្មោះចូលប្រើ', 'username') +
      pf('lgp', 'password', 'ពាក្យសម្ងាត់ (យ៉ាងតិច ៨តួ)', NEWPW) +
      pf('lgp2', 'password2', 'បញ្ជាក់ពាក្យសម្ងាត់', NEWPW) +
      `</div>${err}<div class=lgb><button class=b>ស្នើបង្កើតគណនី</button><button type=button class="b o" data-reg=0>← ត្រឡប់ទៅចូលប្រើ</button></div></form>`;
  } else {
    form =
      `<p class=mu>ចូលប្រើប្រព័ន្ធ</p>${ok}<form data-login method=post novalidate aria-labelledby=lgh><div class=g style="grid-template-columns:1fr">` +
      uf('lgu', 'username', 'ឈ្មោះចូលប្រើ', 'username') +
      pf('lgp', 'password', 'ពាក្យសម្ងាត់', 'current-password') +
      `</div>${err}<div class=lgb><button class=b>ចូល</button><button type=button class="b o" data-reg=1>បង្កើតថ្មី</button></div></form>`;
  }
  $('#app').innerHTML =
    `<div class=lg role=main><div class=card><h2 id=lgh>⛽ ${esc(depotName())}</h2>${w}${form}</div>` +
    `${SETUP ? `<div class=card><details><summary>ស្ដារទិន្នន័យពីប្រព័ន្ធចាស់ (ក្នុង browser)</summary><p class=mu>បិទភ្ជាប់អត្ថបទបម្រុងទុកពីទំព័រ «ការបម្រុងទុកទិន្នន័យ» នៃប្រព័ន្ធចាស់។ គណនី និងពាក្យសម្ងាត់ចាស់នឹងប្រើបានដដែល។</p><textarea id=imp0 rows=5></textarea><br><button class="b o" data-a=imp0>ស្ដារទិន្នន័យ</button></details></div>` : ''}</div>`;
  const u = $(REG && !SETUP ? '#rgn' : '#lgu');
  if (u) u.focus(); // ដាក់ទស្សន៍ទ្រនិចក្នុងវាលដំបូងភ្លាម
}
// សារកំហុសក្នុងទម្រង់ (មិនបាត់ដូច toast) ហើយលុបចោលពេលអ្នកប្រើវាយថ្មី
const lgErr = (m) => {
  const e = $('#lge');
  if (!e) return toast(m);
  e.textContent = m;
  e.hidden = !m;
};
const lgBusy = (fm, on) => {
  fm.setAttribute('aria-busy', on);
  fm.querySelectorAll('button').forEach((x) => (x.disabled = on)); // ការពារចុចពីរដង
};
document.addEventListener('input', (e) => {
  if (e.target.closest && e.target.closest('form[data-login],form[data-register]')) lgErr('');
});
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-pwt]');
  if (!t) return;
  const i = $('#' + t.getAttribute('aria-controls')),
    show = i.type == 'password';
  i.type = show ? 'text' : 'password';
  t.setAttribute('aria-pressed', show);
  t.setAttribute('aria-label', trText(show ? 'លាក់ពាក្យសម្ងាត់' : 'បង្ហាញពាក្យសម្ងាត់'));
  t.title = t.getAttribute('aria-label');
  t.textContent = show ? '🙈' : '👁';
  i.focus();
});
document.addEventListener('click', (e) => {
  const x = e.target.closest && e.target.closest('.dpw input');
  if (x) {
    try {
      x.showPicker();
    } catch (_) {}
  }
});
document.addEventListener('input', (e) => {
  const x = e.target;
  if (x.closest && x.closest('.dpw')) {
    const l = x.nextElementSibling;
    if (l) l.textContent = x.value ? dm(x.value) : 'dd/mm/yyyy';
  }
});
// ប៊ូតុង «បង្កើតថ្មី» / «ត្រឡប់ទៅចូលប្រើ» ប្តូររវាងទម្រង់ទាំងពីរ
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-reg]');
  if (!t) return;
  REG = t.dataset.reg == '1';
  login();
});
document.addEventListener('submit', async (ev) => {
  const fm = ev.target;
  if (fm.dataset.register === undefined) return;
  ev.preventDefault();
  const un = fm.elements.username.value.trim(),
    pw = fm.elements.password.value;
  lgErr('');
  if (!un || pw.length < 8) return lgErr('បញ្ចូលឈ្មោះ និងពាក្យសម្ងាត់យ៉ាងតិច ៨តួ');
  if (pw !== fm.elements.password2.value) {
    fm.elements.password2.focus();
    return lgErr('ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នា');
  }
  lgBusy(fm, true);
  try {
    await api('POST', 'register', { username: un, password: pw, name: fm.elements.fullname.value.trim() });
    REG = false;
    LGMSG = 'បានបង្កើតគណនី — សូមរង់ចាំម្ចាស់អនុម័ត'; // បង្ហាញលើទម្រង់ចូលប្រើ មិនបាត់ដូច toast
    login();
  } catch (e) {
    lgBusy(fm, false);
    lgErr(e.message);
  }
});
document.addEventListener('submit', async (ev) => {
  const fm = ev.target;
  if (fm.dataset.login === undefined) return;
  ev.preventDefault();
  const un = fm.elements.username.value.trim(),
    pw = fm.elements.password.value;
  lgErr('');
  try {
    if (SETUP) {
      if (!un || pw.length < 8) return lgErr('បញ្ចូលឈ្មោះ និងពាក្យសម្ងាត់យ៉ាងតិច ៨តួ');
      lgBusy(fm, true);
      await api('POST', 'setup', { username: un, password: pw });
      SETUP = false;
    } else {
      if (!un || !pw) return lgErr('សូមបញ្ចូលឈ្មោះ និងពាក្យសម្ងាត់');
      lgBusy(fm, true);
      await api('POST', 'login', { username: un, password: pw });
    }
    const st = await api('GET', 'status');
    ME = st.me;
    await load();
    P = 'dash';
    render();
  } catch (e) {
    lgBusy(fm, false);
    lgErr(e.message); // កំហុសពី server (ពាក្យសម្ងាត់ខុស ព្យាយាមច្រើនពេក ។ល។) បង្ហាញក្នុងទម្រង់
    const p = fm.elements.password;
    if (p) p.select(); // ជ្រើសពាក្យសម្ងាត់ទាំងមូល ដើម្បីវាយឡើងវិញបានភ្លាម
  }
});
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t || t.dataset.a != 'imp0') return;
  let o;
  try {
    o = JSON.parse($('#imp0').value);
  } catch (e) {
    return toast('អត្ថបទមិនត្រឹមត្រូវ');
  }
  api('POST', 'import', o)
    .then(async (r) => {
      toast('បានស្ដារ ✓ — សូមចូលដោយគណនីចាស់');
      const st = await api('GET', 'status');
      SETUP = st.setup;
      render();
    })
    .catch((e) => toast(e.message));
});
document.addEventListener('submit', async (ev) => {
  const fm = ev.target;
  if (fm.dataset.pw === undefined) return;
  ev.preventDefault();
  const e = fm.elements;
  if (e.n.value.length < 8) return toast('ពាក្យសម្ងាត់ថ្មីយ៉ាងតិច ៨តួ');
  try {
    await api('POST', 'password', { old: e.o.value, new: e.n.value, target: e.t ? e.t.value : undefined });
    fm.reset();
    toast('បានប្តូរពាក្យសម្ងាត់ ✓');
  } catch (er) {
    toast(er.message);
  }
});
const rst = () => {
  clearTimeout(idle);
  idle = setTimeout(() => {
    if (ME && !NOLOGIN) {
      api('POST', 'logout').catch(() => {});
      ME = null;
      S = DEF();
      render();
    }
  }, 900000);
};
['click', 'keydown', 'change'].forEach((e) => document.addEventListener(e, rst));
rst();
const busy = () => {
  const a = document.activeElement;
  return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName);
};
async function poll() {
  if (!ME || busy()) return;
  try {
    const r = await api('GET', 'rev');
    if (r.rev !== REVSEEN) {
      await load();
      render();
    }
  } catch (e) {
    if (e.status == 401) {
      ME = null;
      S = DEF();
      render();
    }
  }
}
setInterval(poll, 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) poll();
});
(async () => {
  try {
    const st = await api('GET', 'status');
    SETUP = st.setup;
    NOLOGIN = !!st.nologin;
    setDepot(st.depot);
    if (st.me) {
      ME = st.me;
      await load();
    }
  } catch (e) {
    BOOTERR = e.message + ' — ត្រូវបើកប្រព័ន្ធតាមតំណ http://localhost:3000 បន្ទាប់ពីដំណើរការ server';
  }
  render();
})();
