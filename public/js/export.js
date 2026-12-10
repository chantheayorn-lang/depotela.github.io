const XT = (() => {
  // តម្លៃក្រឡា → អត្ថបទ។ មានតែ {h} ជា HTML; អត្ថបទដែលអ្នកប្រើវាយ មិនត្រូវបកស្រាយជា HTML ទេ
  const tx = (v) => {
    let s = String(v == null ? '' : v);
    if (v && v.h !== undefined) {
      const html = String(v.h).replace(/<br\s*\/?>/gi, '; ');
      s = new DOMParser().parseFromString(html, 'text/html').body.textContent; // ឯកសារនេះមិនដំណើរការកូដទេ
    }
    return s.replace(/\s+/g, ' ').trim();
  };
  const get = (i) => {
    const tw = document.querySelectorAll('main .tw')[i];
    if (!tw) return null;
    const card = tw.closest('.card'),
      title = ((card && card.querySelector('h3')) || {}).textContent || document.title;
    if (tw.dataset.xc) {
      const c = tw.dataset.xc,
        m = M[c],
        rows = [...S[c]]
          .reverse()
          .filter(m.flt || (() => true))
          .map((r) => m.c.map((x) => tx(x[1](r))));
      return { title: m.t, heads: m.c.map((x) => x[0]), rows };
    }
    const trs = [...tw.querySelectorAll('tr')],
      cells = trs.map((r) => [...r.children]),
      n = Math.max(...cells.map((r) => r.length)),
      drop = [];
    for (let k = 0; k < n; k++)
      if (
        cells.some(
          (r) =>
            r[k] && r[k].querySelector && (r[k].querySelector('button') || r[k].querySelector('input[type=checkbox]')),
        )
      )
        drop.push(k);
    const val = (c) => {
      if (!c) return '';
      const inp = c.querySelector('input:not([type=checkbox]),select');
      return inp ? inp.value : c.textContent.replace(/\s+/g, ' ').trim();
    };
    const rows = cells.map((r) => r.map((c, k) => (drop.includes(k) ? null : val(c))).filter((x) => x !== null));
    return { title: title.replace(/\(មានសរុប[^)]*\)/, '').trim(), heads: rows[0], rows: rows.slice(1) };
  };
  const num = (s) => {
    const t = String(s).trim();
    if (!/^-?\$?-?[\d,]*\.?\d+(៛| L)?$/.test(t) || /^0\d/.test(t.replace(/[$,៛ L]/g, ''))) return null;
    const v = parseFloat(t.replace(/[$,៛ L]/g, ''));
    return isNaN(v) ? null : v;
  };
  const esc2 = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = (k) => {
    let s = '';
    k++;
    while (k > 0) {
      const m = (k - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      k = Math.floor((k - 1) / 26);
    }
    return s;
  };
  const crcT = (() => {
    const t = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc = (b) => {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const zip = (files) => {
    const e = new TextEncoder(),
      parts = [],
      cd = [];
    let off = 0;
    const u16 = (v) => [v & 255, (v >> 8) & 255],
      u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
    for (const [n, d] of files) {
      const nb = e.encode(n),
        db = e.encode(d),
        c = crc(db);
      const h = new Uint8Array([
        ...u32(0x04034b50),
        ...u16(20),
        ...u16(0x0800),
        ...u16(0),
        ...u16(0),
        ...u16(0x21),
        ...u32(c),
        ...u32(db.length),
        ...u32(db.length),
        ...u16(nb.length),
        ...u16(0),
        ...nb,
      ]);
      parts.push(h, db);
      cd.push(
        new Uint8Array([
          ...u32(0x02014b50),
          ...u16(20),
          ...u16(20),
          ...u16(0x0800),
          ...u16(0),
          ...u16(0),
          ...u16(0x21),
          ...u32(c),
          ...u32(db.length),
          ...u32(db.length),
          ...u16(nb.length),
          ...u16(0),
          ...u16(0),
          ...u16(0),
          ...u16(0),
          ...u32(0),
          ...u32(off),
          ...nb,
        ]),
      );
      off += h.length + db.length;
    }
    const cs = cd.reduce((a, b) => a + b.length, 0);
    return new Blob(
      [
        ...parts,
        ...cd,
        new Uint8Array([
          ...u32(0x06054b50),
          ...u16(0),
          ...u16(0),
          ...u16(cd.length),
          ...u16(cd.length),
          ...u32(cs),
          ...u32(off),
          ...u16(0),
        ]),
      ],
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    );
  };
  const xlsx = (t) => {
    const all = [t.heads, ...t.rows];
    let w = t.heads.map((h, k) =>
      Math.min(40, Math.max(8, ...all.map((r) => String(r[k] == null ? '' : r[k]).length + 2))),
    );
    const rowsX = all
      .map(
        (r, i) =>
          `<row r="${i + 1}">` +
          r
            .map((v, k) => {
              const ref = col(k) + (i + 1),
                n = i ? num(v) : null,
                hd = String(t.heads[k] || ''),
                sx = n === null ? 0 : /៛/.test(v) || /\(៛\)/.test(hd) ? 2 : /\$/.test(v) || /\(\$\)/.test(hd) ? 3 : 0;
              return n !== null
                ? `<c r="${ref}"${sx ? ` s="${sx}"` : ''}><v>${n}</v></c>`
                : `<c r="${ref}"${i ? '' : ' s="1"'} t="inlineStr"><is><t xml:space="preserve">${esc2(v == null ? '' : v)}</t></is></c>`;
            })
            .join('') +
          '</row>',
      )
      .join('');
    const sn =
      esc2(t.title)
        .replace(/[\\\/\?\*\[\]:]/g, ' ')
        .slice(0, 31) || 'Sheet1';
    return zip([
      [
        '[Content_Types].xml',
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      ],
      [
        '_rels/.rels',
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      ],
      [
        'xl/workbook.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sn}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      ],
      [
        'xl/_rels/workbook.xml.rels',
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      ],
      [
        'xl/styles.xml',
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0&quot;៛&quot;;[Red]\-#,##0&quot;៛&quot;"/><numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00##;[Red]\-&quot;$&quot;#,##0.00##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>',
      ],
      [
        'xl/worksheets/sheet1.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${w.map((x, k) => `<col min="${k + 1}" max="${k + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${rowsX}</sheetData></worksheet>`,
      ],
    ]);
  };
  const cap = () => {
    try {
      return window.claude && claude.use
        ? Promise.resolve(claude.use('downloads')).catch(() => null)
        : Promise.resolve(null);
    } catch (_) {
      return Promise.resolve(null);
    }
  };
  const save = async (blob, name) => {
    const d = await cap();
    if (d) {
      try {
        await d.save({ filename: name, data: blob });
        toast('បានរក្សាទុកឯកសារ ✓');
        return 1;
      } catch (e) {
        if (!(e && e.code == 'declined')) toast('ទាញយកមិនបាន: ' + ((e && e.message) || ''));
        return 1;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(a.href);
    }, 2000);
    toast('កំពុងទាញយកឯកសារ…');
    return 0;
  };
  const fname = (t) =>
    (t.title || 'table')
      .replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '')
      .trim()
      .replace(/\s+/g, '-') +
    '-' +
    new Date().toISOString().slice(0, 10);
  const pdfB = async (t) => {
    const W = 1123,
      H = 794,
      M = 30,
      S2 = 2,
      FF = '"Noto Sans Khmer","Khmer OS Battambang","Khmer OS",system-ui,sans-serif',
      title = depotName() + ' — ' + t.title,
      sub = 'កាលបរិច្ឆេទ ' + new Date().toISOString().slice(0, 10) + ' · ' + t.rows.length + ' ជួរ';
    try {
      await document.fonts.ready;
    } catch (_) {}
    const m = document.createElement('canvas').getContext('2d');
    let fs = 13;
    const meas = (f) => {
      m.font = f + 'px ' + FF;
      return t.heads.map(
        (h, i) =>
          Math.max(
            m.measureText(h).width,
            ...t.rows.map((r) => m.measureText(String(r[i] == null ? '' : r[i])).width),
          ) + 14,
      );
    };
    let cw = meas(fs),
      tot = cw.reduce((a, b) => a + b, 0);
    const AV = W - 2 * M;
    if (tot > AV) {
      fs = Math.max(7, Math.floor(((fs * AV) / tot) * 10) / 10);
      cw = meas(fs);
      tot = cw.reduce((a, b) => a + b, 0);
      if (tot > AV) cw = cw.map((x) => (x * AV) / tot);
    } else cw = cw.map((x) => (x * AV) / tot);
    const rh = Math.round(fs * 2),
      top0 = M + 56,
      per = Math.max(1, Math.floor((H - M - top0 - rh) / rh)),
      pages = [],
      all = t.rows,
      np = Math.max(1, Math.ceil(all.length / per));
    for (let pi = 0; pi < np; pi++) {
      const c = document.createElement('canvas');
      c.width = W * S2;
      c.height = H * S2;
      const x = c.getContext('2d');
      x.scale(S2, S2);
      x.fillStyle = '#fff';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#000';
      x.textBaseline = 'middle';
      x.font = 'bold 18px ' + FF;
      x.fillText(title, M, M + 10);
      x.font = '12px ' + FF;
      x.fillText(sub + ' · ទំព័រ ' + (pi + 1) + '/' + np, M, M + 34);
      let y = top0;
      const row = (cells, hd) => {
        let xx = M;
        cells.forEach((v, i) => {
          if (hd) {
            x.fillStyle = '#eee';
            x.fillRect(xx, y, cw[i], rh);
          }
          x.strokeStyle = '#888';
          x.lineWidth = 0.6;
          x.strokeRect(xx, y, cw[i], rh);
          x.fillStyle = '#000';
          x.font = (hd ? 'bold ' : '') + fs + 'px ' + FF;
          let s = String(v == null ? '' : v);
          while (s.length > 1 && x.measureText(s).width > cw[i] - 8) s = s.slice(0, -1);
          x.fillText(s, xx + 5, y + rh / 2);
          xx += cw[i];
        });
        y += rh;
      };
      row(t.heads, 1);
      all.slice(pi * per, (pi + 1) * per).forEach((r) => row(r));
      const d = c.toDataURL('image/jpeg', 0.92).split(',')[1],
        b = atob(d),
        u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      pages.push({ u, w: c.width, h: c.height });
    }
    const enc = new TextEncoder(),
      ch = [],
      off = [];
    let len = 0;
    const put = (a) => {
        const u = typeof a == 'string' ? enc.encode(a) : a;
        ch.push(u);
        len += u.length;
      },
      obj = (n, a) => {
        off[n] = len;
        put(n + ' 0 obj\n');
        a.forEach(put);
        put('\nendobj\n');
      };
    put('%PDF-1.4\n');
    const N = pages.length,
      PW = 842,
      PH = 595;
    obj(1, ['<</Type/Catalog/Pages 2 0 R>>']);
    obj(2, ['<</Type/Pages/Count ' + N + '/Kids [' + pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') + ']>>']);
    pages.forEach((p, i) => {
      const b = 3 + i * 3,
        cs = 'q ' + PW + ' 0 0 ' + PH + ' 0 0 cm /Im0 Do Q';
      obj(b, [
        '<</Type/Page/Parent 2 0 R/MediaBox [0 0 ' +
          PW +
          ' ' +
          PH +
          ']/Resources<</XObject<</Im0 ' +
          (b + 2) +
          ' 0 R>>>>/Contents ' +
          (b + 1) +
          ' 0 R>>',
      ]);
      obj(b + 1, ['<</Length ' + cs.length + '>>\nstream\n' + cs + '\nendstream']);
      obj(b + 2, [
        '<</Type/XObject/Subtype/Image/Width ' +
          p.w +
          '/Height ' +
          p.h +
          '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' +
          p.u.length +
          '>>\nstream\n',
        p.u,
        '\nendstream',
      ]);
    });
    const nO = 2 + N * 3,
      xr = len;
    put('xref\n0 ' + (nO + 1) + '\n0000000000 65535 f \n');
    for (let i = 1; i <= nO; i++) put(String(off[i]).padStart(10, '0') + ' 00000 n \n');
    put('trailer\n<</Size ' + (nO + 1) + '/Root 1 0 R>>\nstartxref\n' + xr + '\n%%EOF');
    return new Blob(ch, { type: 'application/pdf' });
  };
  const pdf = async (t) => {
    try {
      const bl = await pdfB(t);
      await save(bl, fname(t) + '.pdf');
      return;
    } catch (err) {
      console.error(err);
    }
    return pdfP(t);
  };
  const pdfP = async (t) => {
    if (await cap()) {
      const html =
        '<!DOCTYPE html><html lang=km><head><meta charset=utf-8><title>' +
        esc2(fname(t)) +
        '</title><style>body{font-family:system-ui,"Noto Sans Khmer","Khmer OS",sans-serif;padding:16px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #888;padding:4px 6px;text-align:left}th{background:#eee}h2{font-size:16px;margin:0 0 4px}</style></head><body><h2>' +
        esc2(depotName()) +
        ' — ' +
        esc2(t.title) +
        '</h2><p>កាលបរិច្ឆេទ ' +
        new Date().toISOString().slice(0, 10) +
        ' · ' +
        t.rows.length +
        ' ជួរ</p><table><tr>' +
        t.heads.map((h) => `<th>${esc2(h)}</th>`).join('') +
        '</tr>' +
        t.rows.map((r) => '<tr>' + r.map((c) => `<td>${esc2(c)}</td>`).join('') + '</tr>').join('') +
        '</table><script>onload=function(){setTimeout(function(){print()},300)}<\/script></body></html>';
      await save(new Blob([html], { type: 'text/html' }), fname(t) + '.html');
      toast('បើកឯកសារដែលទាញយក ហើយជ្រើស «Save as PDF» នៅប្រអប់បោះពុម្ព');
      return;
    }
    document.getElementById('pv')?.remove();
    const p = document.createElement('div');
    p.id = 'pv';
    p.innerHTML =
      '<h2></h2><p class=mu></p><table><tr>' +
      t.heads.map((h) => `<th>${esc2(h)}</th>`).join('') +
      '</tr>' +
      t.rows.map((r) => '<tr>' + r.map((c) => `<td>${esc2(c)}</td>`).join('') + '</tr>').join('') +
      '</table>';
    p.querySelector('h2').textContent = depotName() + ' — ' + t.title;
    p.querySelector('p').textContent =
      'កាលបរិច្ឆេទ ' + new Date().toISOString().slice(0, 10) + ' · ' + t.rows.length + ' ជួរ';
    document.body.appendChild(p);
    const doc = document.title;
    document.title = fname(t);
    window.onafterprint = () => {
      p.remove();
      document.title = doc;
      window.onafterprint = null;
    };
    setTimeout(() => window.print(), 50);
  };
  const bar = () => {
    if (isSeller()) return;
    document.querySelectorAll('main .tw').forEach((tw, i) => {
      const cd = tw.closest('.card'),
        sb = cd && cd.querySelector('#sbar');
      if (sb) {
        if (!sb.querySelector('[data-x]'))
          sb.insertAdjacentHTML(
            'beforeend',
            `<button type=button class="b o" data-x="xlsx:${i}">📊 ទាញយក Excel</button><button type=button class="b o" data-x="pdf:${i}">📄 PDF / បោះពុម្ព</button>`,
          );
        return;
      }
      {
        const pv = tw.previousElementSibling;
        if (pv && pv.classList.contains('xb')) {
          if (pv.dataset.pre && !pv.querySelector('[data-x]'))
            pv.insertAdjacentHTML(
              'beforeend',
              `<button type=button class="b o" data-x="xlsx:${i}">📊 ទាញយក Excel</button><button type=button class="b o" data-x="pdf:${i}">📄 PDF / បោះពុម្ព</button>`,
            );
          return;
        }
      }
      const b = document.createElement('div');
      b.className = 'xb';
      b.innerHTML = `<button type=button class="b o" data-x="xlsx:${i}">📊 ទាញយក Excel</button><button type=button class="b o" data-x="pdf:${i}">📄 PDF / បោះពុម្ព</button>`;
      tw.parentNode.insertBefore(b, tw);
    });
  };
  const run = (s) => {
    if (isSeller()) return;
    const [k, i] = s.split(':'),
      t = get(+i);
    if (!t || !t.heads) return toast('គ្មានទិន្នន័យ');
    if (k == 'xlsx') save(xlsx(t), fname(t) + '.xlsx');
    else pdf(t);
  };
  return { bar, run, get, xlsx };
})();
