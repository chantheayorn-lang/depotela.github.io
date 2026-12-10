const LPT = { ម៉ាស៊ូត: 1190, សាំងធម្មតា: 1390, សាំងស៊ុបពែរ: 1390, ហ្គាស: 1820 },
  normFuels = () =>
    S.fuels.forEach((f) => {
      if (f.lpt == null) f.lpt = LPT[f.name] || 1000;
      if ((f.name == 'សាំងធម្មតា' || f.name == 'សាំងស៊ុបពែរ') && (f.lpt == 1350 || f.lpt == 1330)) f.lpt = 1390;
      if (f.name == 'ហ្គាស' && f.lpt == 1850) f.lpt = 1820;
    });
function buySync(fm, src) {
  const e = fm.elements,
    f = fu(e.fuel.value),
    lp = num(f.lpt),
    q = PN(e.qty.value) || 0,
    t = lp > 0 ? q / lp : 0;
  if (src == 'tot') {
    const T = PN(e.tot.value) || 0;
    e.price.value = t > 0 && T > 0 ? +(T / t).toFixed(2) : '';
  } else {
    const p = PN(e.price.value) || 0;
    e.tot.value = t > 0 && p > 0 ? +(t * p).toFixed(2) : '';
  }
}
function buyUI(fm) {
  buySync(fm);
}
function buyPrev(fm) {
  const el = $('#buyprev');
  if (!el) return;
  const e = fm.elements,
    f = fu(e.fuel.value),
    q = PN(e.qty.value) || 0,
    lp = num(f.lpt),
    p = lp > 0 ? (PN(e.price.value) || 0) / lp : 0,
    L = q,
    got = e.st.value == 'ទទួលរួច';
  el.innerHTML =
    q > 0
      ? '<b>' +
        fl(L) +
        ' លីត្រ</b> · សរុប <b>' +
        USD(q * p) +
        '</b> · ' +
        (got
          ? 'ស្តុក ' + esc(f.name) + ' នឹងកើនពី ' + fl(stk(f)) + ' ទៅ <b>' + fl(stk(f) + L) + ' លីត្រ</b>'
          : '<span class=neg>មិនទាន់ចូលស្តុក (រង់ចាំទទួលទំនិញ)</span>')
      : '<span class=mu>បញ្ចូលបរិមាណ ដើម្បីមើលស្តុកដែលនឹងកើនឡើង</span>';
}
document.addEventListener('focusin', (ev) => {
  const el = ev.target;
  if (el.id == 'cfq' && el.value && !window.__nf) {
    el.dataset.prev = el.value;
    el.placeholder = el.value;
    el.value = '';
    try {
      el.showPicker && el.showPicker();
    } catch (_) {}
  }
});
document.addEventListener('focusout', (ev) => {
  const el = ev.target;
  if (el.id == 'cfq' && el.value === '' && el.dataset.prev !== undefined) {
    el.value = el.dataset.prev;
    delete el.dataset.prev;
  }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key == 'Enter' && ev.target.id == 'dhq') {
    ev.preventDefault();
    DH = ev.target.value.trim();
    {
      const m = document.getElementById('dhm');
      DHM = m ? m.value : '';
    }
    render();
    return;
  }
  if (ev.key == 'Enter' && ev.target.id == 'bfq') {
    ev.preventDefault();
    BF = bfRead();
    render();
  }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el.dataset && el.dataset.dt) {
    const _pick = ev.inputType == 'insertReplacementText' || !ev.inputType;
    const dg = el.value.replace(/\D/g, '').slice(0, 8);
    el.value =
      dg.length > 4
        ? dg.slice(0, 2) + '/' + dg.slice(2, 4) + '/' + dg.slice(4)
        : dg.length > 2
          ? dg.slice(0, 2) + '/' + dg.slice(2)
          : dg;
    if (el.id == 'cfd' && el.value != '' && !md(el.value)) return;
    if (_pick && el.name == 'date' && el.form && el.form.dataset.c == 'spay' && md(el.value)) {
      SF = md(el.value);
      render();
      return;
    }
  }
  if (el.id == 'cfq' || el.id == 'cfd' || el.id == 'cfo') {
    CF.q = document.getElementById('cfq').value;
    CF.d = md(document.getElementById('cfd').value);
    CF.o = document.getElementById('cfo').checked ? 1 : 0;
    const id = el.id,
      pos = el.selectionStart;
    render();
    const n = document.getElementById(id);
    if (n && id == 'cfq') {
      window.__nf = 1;
      n.focus();
      window.__nf = 0;
      try {
        n.setSelectionRange(pos, pos);
      } catch (_) {}
    }
    return;
  }
  if (el.inputMode == 'decimal' && el.tagName == 'INPUT') {
    const v = el.value,
      c = v.replace(/[^0-9០-៩.,\-]/g, '').replace(/(?!^)-/g, '');
    if (c !== v) {
      const pos = el.selectionStart - (v.length - c.length);
      el.value = c;
      try {
        el.setSelectionRange(pos, pos);
      } catch (_) {}
    }
  }
  const fm = ev.target.form;
  if (fm && fm.dataset.c == 'buy') {
    buySync(fm, ev.target.name == 'tot' ? 'tot' : '');
    buyPrev(fm);
  }
});
function render() {
  DEBT_LEFT = null; // ទិន្នន័យអាចប្រែ (កែក្នុងកន្លែងដដែល) ត្រូវគណនា «ជំពាក់នៅសល់» ឡើងវិញ
  normFuels();
  if (!ME) return login();
  if (!ok(P)) P = (PG.find((p) => ok(p[0])) || PG[0])[0];
  const us = S.users.filter((u) => u.on == 'សកម្ម');
  $('#app').innerHTML =
    `<nav><b>⛽ ${esc(DEPOT.name)}<br><small>${esc(DEPOT.sub)}</small></b>` +
    PG.filter((p) => ok(p[0]))
      .map((p) => `<button data-p="${p[0]}" class="${p[0] == P ? 'on' : ''}">${p[1]} ${p[2]}</button>`)
      .join('') +
    `</nav><main><div class=top><h2${P == 'dash' ? ' style="font-size:30px"' : ''}>${PG.find((p) => p[0] == P)[2]}</h2><span class=mu>👤 ${esc(cu().name)} (${cu().role}) <button class="b o" data-a=thq title="រូបរាង ថ្ងៃ / យប់">${themeIsDark() ? '☀️' : '🌙'}</button> ${NOLOGIN ? '' : '<button class="b o" data-a=out>ចាកចេញ</button>'}</span></div>${V[P]()}</main>` +
    DLD();
  applyEdit();
  lockRetail(document.querySelector('form[data-c="sales"]')); // ប្រភេទលក់ដើម = រាយ ត្រូវចាក់សោភ្លាម
  enhDates();
  XT.bar();
  document.querySelectorAll('div[style*=overflow-x]').forEach((s) => {
    s.scrollLeft = s.scrollWidth;
  });
  if (P == 'buy') {
    const fm = document.querySelector('form[data-c=buy]');
    if (fm) buyPrev(fm);
  }
}
function enhDates(root) {
  (root || document).querySelectorAll('input[data-dt]').forEach((el) => {
    if (el.dataset.enh) return;
    el.dataset.enh = 1;
    el.removeAttribute('list');
    const w = document.createElement('span');
    w.style.cssText = 'display:flex;gap:4px;align-items:stretch';
    el.before(w);
    w.appendChild(el);
    el.style.flex = '1';
    el.style.minWidth = '0';
    const bt = document.createElement('button');
    bt.type = 'button';
    bt.className = 'b o dpb';
    bt.textContent = '▾ 📅';
    bt.title = 'ជ្រើសថ្ងៃ ខែ ឆ្នាំ';
    bt.style.cssText = 'padding:0 10px;white-space:nowrap';
    w.appendChild(bt);
    bt.addEventListener('click', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      openCal(el, bt);
    });
    el.style.cursor = 'pointer';
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      openCal(el, bt, 1);
    });
  });
}
function openCal(el, bt, keep) {
  const old = document.getElementById('dpop');
  if (old) {
    const same = old._el === el;
    old.remove();
    if (same && !keep) return;
    if (same && keep) return openCalNew(el, bt);
  }
  openCalNew(el, bt);
}
function openCalNew(el, bt) {
  const MN = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'],
    WD = ['អា', 'ច', 'អ', 'ពុ', 'ព្រ', 'សុ', 'ស'],
    cy = new Date().getFullYear(),
    cur = md(el.value) || td();
  let y = +cur.slice(0, 4),
    m = +cur.slice(5, 7) - 1;
  const pop = document.createElement('div');
  pop.id = 'dpop';
  pop._el = el;
  const r = el.getBoundingClientRect();
  pop.style.cssText =
    'position:fixed;z-index:300;background:var(--bg,#fff);color:var(--tx,#222);border:1px solid #bbb;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.3);padding:10px;width:270px;font-size:14px;left:' +
    Math.max(4, Math.min(r.left, innerWidth - 274)) +
    'px;top:' +
    Math.min(r.bottom + 4, innerHeight - 330) +
    'px';
  const pick = (iso) => {
    el.value = dm(iso);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    pop.remove();
  };
  const draw = () => {
    const first = new Date(y, m, 1).getDay(),
      dim = new Date(y, m + 1, 0).getDate(),
      sel = md(el.value),
      t = td();
    let g = '';
    for (let i = 0; i < first; i++) g += '<span></span>';
    for (let d = 1; d <= dim; d++) {
      const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      g +=
        '<button type=button data-d="' +
        iso +
        '" style="border:0;border-radius:6px;padding:6px 0;cursor:pointer;' +
        (iso == sel
          ? 'background:#1a73e8;color:#fff;'
          : iso == t
            ? 'border:1px solid #1a73e8;background:transparent;color:inherit;'
            : 'background:transparent;color:inherit;') +
        '">' +
        d +
        '</button>';
    }
    const ys = [];
    for (let k = cy - 6; k <= cy + 2; k++) ys.push(k);
    if (!ys.includes(y)) ys.push(y);
    ys.sort((a, b) => a - b);
    pop.innerHTML =
      '<div style="display:flex;gap:4px;margin-bottom:8px"><button type=button data-n=-1 class="b o" style="padding:2px 8px">‹</button><select data-m style="flex:1">' +
      MN.map((n, i) => '<option value=' + i + (i == m ? ' selected' : '') + '>' + n + '</option>').join('') +
      '</select><select data-y style="width:80px">' +
      ys.map((k) => '<option' + (k == y ? ' selected' : '') + '>' + k + '</option>').join('') +
      '</select><button type=button data-n=1 class="b o" style="padding:2px 8px">›</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center">' +
      WD.map((x) => '<b style="font-size:12px;opacity:.7">' + x + '</b>').join('') +
      g +
      '</div><div style="display:flex;justify-content:space-between;margin-top:8px"><button type=button data-t class="b o" style="padding:3px 10px">ថ្ងៃនេះ</button>' +
      (el.id == 'cfd' || el.dataset.rp ? '' : '') +
      '<button type=button data-x class="b o" style="padding:3px 10px">បិទ</button></div>';
  };
  pop.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const t = ev.target.closest('button,select');
    if (!t) return;
    if (t.dataset.d) return pick(t.dataset.d);
    if (t.dataset.n) {
      m += +t.dataset.n;
      if (m < 0) {
        m = 11;
        y--;
      }
      if (m > 11) {
        m = 0;
        y++;
      }
      return draw();
    }
    if (t.dataset.t !== undefined) return pick(td());
    if (t.dataset.x !== undefined) return pop.remove();
  });
  pop.addEventListener('change', (ev) => {
    ev.stopPropagation();
    const t = ev.target;
    if (t.dataset.m !== undefined) m = +t.value;
    if (t.dataset.y !== undefined) y = +t.value;
    draw();
  });
  draw();
  document.body.appendChild(pop);
}
document.addEventListener(
  'click',
  (ev) => {
    const p = document.getElementById('dpop');
    if (p && !p.contains(ev.target) && !(ev.target.closest && ev.target.closest('.dpb'))) p.remove();
  },
  true,
);
// លក់រាយ៖ ប្រអប់តម្លៃចាក់សោ (តាមតម្លៃដែលកំណត់); លក់ដុំ៖ កែបាន
function lockRetail(fm) {
  const e = fm && fm.elements;
  if (!e || !e.type || !e.p) return;
  e.p.readOnly = e.type.value == 'រាយ';
  e.p.title = e.p.readOnly ? 'លក់រាយ៖ តម្លៃយកតាមការកំណត់ក្នុងទំព័រ «តម្លៃ និងចំណេញ» (ជ្រើស «លក់ដុំ» ដើម្បីកែ)' : '';
}
// ប្រភេទលក់តាមអតិថិជន៖ មានអតិថិជន = តាមប្រភេទលក់របស់គាត់ (ដុំ/រាយ) ; មិនបានជ្រើសអតិថិជន = លក់រាយ (កែបាននៅតែបាន)
function typeByCus(fm) {
  const e = fm.elements;
  if (!e.type || !e.cus) return;
  const cu_ = S.cus.find((x) => x.id == e.cus.value),
    want = cu_ ? cu_.st || 'ដុំ' : 'រាយ';
  if (e.type.value == want) return;
  e.type.value = want;
  if (want == 'រាយ') e.p.value = fu(e.fuel.value).price; // លក់រាយ៖ តម្លៃតាមការកំណត់
  lockRetail(fm);
}
// ស្លាកលេខរថយន្ត (ប្រអប់ជ្រើសរើស ដូចវិធីបង់ប្រាក់)៖ បង្ហាញឡានរបស់អតិថិជនដែលបានជ្រើស។ fill = ដាក់ស្វ័យប្រវត្តិបើមានឡានតែមួយ
// keep = ស្លាកលេខដែលបានកត់រួច (ពេលកែ) រក្សាទុកទោះមិនមានក្នុងបញ្ជីអតិថិជនឥឡូវ
function plateSync(fm, fill, keep) {
  const el = fm.elements.plate;
  if (!el || !fm.elements.cus) return;
  const list = platesOf(fm.elements.cus.value),
    cur = keep != null ? keep : el.value,
    opts = !fill && cur && !list.includes(cur) ? [...list, cur] : list;
  el.innerHTML = '<option value="">— គ្មាន —</option>' + opts.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  el.value = fill && list.length == 1 ? list[0] : opts.includes(cur) ? cur : '';
}
function applyEdit() {
  if (!EDIT) return;
  const fm = document.querySelector('form[data-c="' + EDIT.c + '"]'),
    r = S[EDIT.c].find((x) => x.id == EDIT.id);
  if (!fm || !r) {
    EDIT = null;
    return;
  }
  const m = M[EDIT.c],
    v = m.e ? m.e(r) : r;
  for (const f of m.f) {
    const el = fm.elements[f.k];
    if (el && v[f.k] != null) el.value = v[f.k];
  }
  if (EDIT.c == 'sales' && fm.elements.cus) {
    const s = fm.elements.cus,
      o = cof(fk(fu(r.fuel)));
    if (r.cus && !o.some((x) => x[0] == r.cus)) o.push([r.cus, nm('cus', r.cus)]);
    s.innerHTML = o.map((x) => `<option value="${esc(x[0])}">${esc(x[1])}</option>`).join('');
    s.value = r.cus || '';
    plateSync(fm, false, r.plate || ''); // ស្លាកលេខដែលបានកត់ មិនត្រូវប្តូរពេលកែ
  }
  if (EDIT.c == 'buy') buySync(fm);
  if (EDIT.c == 'sales') lockRetail(fm);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('button');
  if (!b || b.type != 'submit') return;
  const fm = b.form;
  if (!fm || !(fm.dataset.c || fm.dataset.pw !== undefined)) return;
  ev.preventDefault();
  fm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
});
document.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const fm = ev.target,
    c = fm.dataset.c;
  if (!c) return;
  const m = M[c],
    ed = EDIT && EDIT.c == c ? EDIT : null,
    // dataset.rid = id នៃការរក្សាទុកដែលបរាជ័យ៖ ព្យាយាមម្តងទៀតដោយ id ដដែល មិនបង្កើតកំណត់ត្រាស្ទួន
    r = { id: ed ? ed.id : fm.dataset.rid || uid() },
    msg = (t, ok) => {
      info(ok, t);
      toast(t);
      if (!ok && fm.elements.cus && /អតិថិជន/.test(t)) {
        fm.elements.cus.style.outline = '2px solid var(--rd)';
        fm.elements.cus.focus();
      }
      const e = document.querySelector('form[data-c="' + c + '"] .fmsg');
      if (e) {
        e.textContent = (ok ? '✓ ' : '⚠ ') + t;
        e.className = 'fmsg ' + (ok ? 'pos' : 'neg');
      }
    };
  const old = S[c].find((x) => x.id == r.id); // កំណត់ត្រាកំពុងកែ (undefined = ថ្មី)
  let future = false; // មានថ្ងៃអនាគតឬទេ (ពិនិត្យបន្ទាប់ពីអានគ្រប់វាល ព្រោះអាស្រ័យស្ថានភាពការទិញ)
  for (const f of m.f) {
    if (f.hid || (f.editOnly && !fm.elements[f.k])) {
      r[f.k] = ed ? ((S[c].find((x) => x.id == ed.id) || {})[f.k] ?? 0) : 0;
      continue;
    }
    let v = fm.elements[f.k].value;
    if (f.nb && !v.trim()) {
      r[f.k] = ''; // ទទេ = មិនបានបញ្ចូល (ខុសពី 0)
      continue;
    }
    if (f.t == 'number') {
      v = PN(v);
      if (isNaN(v)) {
        if (!f.z) return msg('សូមបញ្ចូល ' + f.l);
        v = 0;
      }
      if (f.neg ? v == 0 : v < 0 || (!f.z && v == 0)) return msg('តម្លៃមិនត្រឹមត្រូវ៖ ' + f.l);
    } else if (f.t == 'date') {
      v = md(v);
      if (!v) return msg('ថ្ងៃមិនត្រឹមត្រូវ — សូមវាយជា dd/mm/yyyy (ឧ. 25/12/2026)');
      if (v > td()) future = true;
    } else if (f.req && !v.trim()) return msg('សូមបញ្ចូល ' + f.l);
    if (f.t == 'number' && (f.k == 'l' || f.k == 'qty')) v = Math.round(v * 100) / 100;
    if (f.usd) v = Math.round(v * (num(old && old.fx) || FX()));
    r[f.k] = v;
  }
  // ថ្ងៃអនាគតមិនអនុញ្ញាតទេ (ច្រើនតែវាយខុសឆ្នាំ) លើកលែងបញ្ជាទិញដែលមិនទាន់ទទួល និងថ្ងៃដែលមិនបានប្តូរពេលកែកំណត់ត្រាចាស់
  if (future && !(c == 'buy' && r.st == 'បញ្ជាទិញ') && !(old && old.date == r.date)) return msg('ថ្ងៃមិនអាចជាថ្ងៃអនាគតទេ — សូមពិនិត្យថ្ងៃ ខែ ឆ្នាំ');
  const orig = S[c],
    oi = orig.findIndex((x) => x.id == r.id);
  if (oi >= 0) S[c] = orig.filter((x) => x.id != r.id);
  const bad = m.v && m.v(r, old);
  if (bad) {
    S[c] = orig;
    return msg(bad);
  }
  if (c == 'users') {
    try {
      await api('POST', 'users', { name: r.name, username: r.user, password: r.pw, role: r.role, on: r.on });
      await load();
      render();
      toast('បានរក្សាទុកគណនី ✓');
    } catch (e) {
      toast(e.message);
    }
    return;
  }
  if (oi >= 0) S[c].splice(oi, 0, r);
  else S[c].push(r);
  // ទុកអ្វីដែលបានវាយ ដើម្បីដាក់ត្រឡប់ក្នុងទម្រង់ បើ server មិនទទួល
  const typed = [...fm.elements]
      .filter((x) => x.name)
      .map((x) => ({ name: x.name, value: x.value, options: x.tagName == 'SELECT' ? x.innerHTML : null })),
    page = P;
  EDIT = null;
  if (c == 'cus' || c == 'sup') CM = false;
  const sent = save();
  render();
  toast('កំពុងរក្សាទុក…');
  const err = await sent;
  if (!err) return msg((ed ? 'បានកែប្រែ ' : 'បានរក្សាទុក ') + (r.name ? '«' + r.name + '»' : ''), 1);
  if (ME && P == page) {
    EDIT = ed;
    if (c == 'cus' || c == 'sup') CM = c;
    render();
    const again = document.querySelector('form[data-c="' + c + '"]');
    if (again) {
      again.dataset.rid = r.id;
      for (const t of typed) {
        const x = again.elements[t.name];
        if (!x) continue;
        if (t.options !== null) x.innerHTML = t.options;
        x.value = t.value;
      }
      if (c == 'sales') lockRetail(again);
    }
  }
  msg(err);
});
document.addEventListener('change', (ev) => {
  const t = ev.target,
    d = t.dataset;
  if (t.name == 'pay' && t.form && t.form.dataset.c == 'sales' && t.form.elements.cus)
    t.form.elements.cus.style.outline = t.value == 'debt' ? '2px solid var(--rd)' : '';
  if (t.name == 'cus' && t.value && t.style) t.style.outline = '';
  if (t.id == 'dhq') {
    DH = t.value;
    const m = document.getElementById('dhm');
    DHM = m ? m.value : '';
    return render();
  }
  if (t.id == 'cpsel') {
    CP = t.value;
    return render();
  }
  if (d.perm) {
    if (cu().role != OWN) return;
    const [i, p] = d.perm.split(':'),
      u = S.users.find((x) => x.id == i),
      cur = u.pg || [...(PERM[u.role] || [])],
      pg = t.checked ? [...new Set([...cur, p])] : cur.filter((x) => x != p);
    userOp(api('PATCH', 'users/' + i, { pg }));
    return;
  }
  if (d.fid) {
    const f = S.fuels.find((x) => x.id == d.fid);
    // ប្រអប់ទទេមិនមែនជា 0 ទេ៖ ដាក់តម្លៃចាស់វិញ
    if (t.value.trim() === '' || !(Number(t.value) >= 0)) {
      toast('សូមបញ្ចូលលេខ — មិនទាន់បានកែ');
      return render();
    }
    f[d.k] = Number(t.value);
    save();
    return render();
  }
  if (d.rp) {
    if (d.rp == 'd' && !t.value) return;
    RP[d.rp] = t.value;
    return render();
  }
  const fm = t.form,
    c = fm && fm.dataset.c;
  if (!c) return;
  const e = fm.elements;
  if (c == 'sales' && t.name == 'type') {
    if (t.value == 'រាយ') e.p.value = fu(e.fuel.value).price; // ត្រឡប់ទៅតម្លៃកំណត់
    lockRetail(fm);
  }
  if (c == 'sales' && t.name == 'fuel') {
    e.p.value = fu(t.value).price;
    if (e.pump) {
      if (fk(fu(t.value)) == 'ហ្គាស') e.pump.value = 4;
      else if (e.pump.value == '4') e.pump.value = 1;
    }
    const s = e.cus,
      v = s.value;
    s.innerHTML = cof(fk(fu(t.value)))
      .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
      .join('');
    if ([...s.options].some((o) => o.value == v)) s.value = v;
    plateSync(fm, true);
    if (v && !s.value) typeByCus(fm); // អតិថិជនដែលបានជ្រើសបាត់ពីបញ្ជី (ប្រភេទប្រេងផ្សេង) → លក់រាយ
  }
  if (c == 'sales' && t.name == 'cus') {
    plateSync(fm, true);
    typeByCus(fm);
  }
  if (c == 'buy' && t.name == 'fuel') buyUI(fm);
  if (c == 'buy') buyPrev(fm);
  if (c == 'meters' && t.name == 'pump') {
    const l = [...S.meters].reverse().find((x) => x.pump == t.value);
    e.o.value = l ? l.e : '';
  }
});
