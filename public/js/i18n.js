// ភាសាប្រព័ន្ធ (km / en)៖ កូដទាំងអស់សរសេរជាខ្មែរ ហើយពេលជ្រើស English ទើបបកអត្ថបទដែលបង្ហាញក្នុងទំព័រ
// ហេតុអ្វីបកក្នុង DOM៖ ឈ្មោះវាល ប៊ូតុង សារ និងប្រអប់ ត្រូវបកដូចគ្នា ដោយមិនកែគ្រប់កន្លែងដែលបង្កើតអត្ថបទ
// ទិន្នន័យអ្នកប្រើ (ឈ្មោះអតិថិជន ចំណាំ ។ល។) មិនត្រូវបកទេ៖ ប្រើតែការផ្គូផ្គងពេញអត្ថបទ ឬឃ្លាវែងដែលស្គាល់
let LANG = 'km';
const KHMER = /[ក-៿]/;
const trCache = new Map();
// បកអត្ថបទមួយ (រក្សាចន្លោះដើម/ចុង)។ គ្មានក្នុងតារាង = នៅដដែល
const trText = (s) => {
  if (LANG != 'en' || !KHMER.test(s)) return s;
  if (trCache.has(s)) return trCache.get(s);
  const core = s.trim(),
    lead = s.slice(0, s.indexOf(core)),
    tail = s.slice(s.indexOf(core) + core.length);
  let out = EN[core];
  if (out === undefined) {
    for (const [re, fn] of EN_RE) {
      const m = core.match(re);
      if (m) {
        out = fn(...m.slice(1)); // ក្រុមដែលចាប់បាន ផ្ញើដោយមិនទាន់បក (មុខងារបកខ្លួនឯងតាមត្រូវការ)
        break;
      }
    }
  }
  if (out === undefined && core.length >= 8) {
    // ឃ្លាវែងដែលស្គាល់ នៅក្នុងអត្ថបទវែងជាងនេះ (ឃ្លាខ្លីមិនជំនួស ដើម្បីកុំប៉ះឈ្មោះក្នុងទិន្នន័យ)
    let t = core;
    for (const k of EN_LONG) t = t.split(k).join(EN[k]);
    if (t !== core) out = t;
  }
  const r = out === undefined ? s : lead + out + tail;
  if (trCache.size > 5000) trCache.clear();
  trCache.set(s, r);
  return r;
};
const ATTRS = ['title', 'placeholder', 'aria-label'];
const trTree = (root) => {
  if (LANG != 'en' || !root) return;
  if (root.nodeType == 3) {
    const t = trText(root.nodeValue);
    if (t != root.nodeValue) root.nodeValue = t;
    return;
  }
  if (root.nodeType != 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = root; n; n = w.nextNode()) {
    if (n.nodeType == 3) {
      if (n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) continue;
      const t = trText(n.nodeValue);
      if (t != n.nodeValue) n.nodeValue = t;
    } else {
      for (const a of ATTRS) {
        const v = n.getAttribute(a);
        if (v && KHMER.test(v)) n.setAttribute(a, trText(v));
      }
    }
  }
};
let langObs = null;
// ប្តូរភាសា៖ km → en បកទំព័រភ្លាម ហើយតាមដានអ្វីដែលបន្ថែមថ្មី ; en → km បង្ហាញទំព័រឡើងវិញពីកូដខ្មែរ
const setLang = (l) => {
  l = l == 'en' ? 'en' : 'km';
  if (l == LANG) return;
  LANG = l;
  trCache.clear();
  document.documentElement.lang = l;
  if (l == 'en') {
    trTree(document.body);
    langObs = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type == 'characterData') trTree(m.target);
        else m.addedNodes.forEach(trTree);
      }
    });
    langObs.observe(document.body, { childList: true, subtree: true, characterData: true });
  } else {
    if (langObs) langObs.disconnect();
    langObs = null;
    if (typeof render == 'function') render();
  }
};
