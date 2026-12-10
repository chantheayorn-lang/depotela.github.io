'use strict';
// បិទ server ដោយស្វ័យប្រវត្តិ ពេលទំព័រទាំងអស់ត្រូវបានបិទ (ប្រើពេលបើកតាម open-app.bat)
const { AUTO_EXIT, AUTO_EXIT_MS } = require('./config');
const { fromThisComputer } = require('./request-origin');

const open = new Set();
let timer = null;
let exit = () => {};

const onIdle = fn => { exit = fn; };
const countdown = () => { clearTimeout(timer); timer = setTimeout(() => exit(), AUTO_EXIT_MS); };
// មានសំណើថ្មីពេលកំពុងរាប់ (ឧ. ទំព័រកំពុង Refresh) ត្រូវរាប់ម្តងទៀត
const touch = () => { if (timer && !open.size) countdown(); };

// ទំព័រទុកការតភ្ជាប់នេះបើកជានិច្ច៖ ពេលវាដាច់ មានន័យថាទំព័រត្រូវបានបិទ
function alive(req, res) {
  // 204 = ប្រាប់ browser កុំភ្ជាប់ម្តងទៀត
  if (!AUTO_EXIT || !fromThisComputer(req)) { res.writeHead(204); return res.end(); }
  clearTimeout(timer);
  open.add(res);
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
  res.write('retry: 200\n\n');
  res.on('close', () => {
    open.delete(res);
    // រង់ចាំសិន ព្រោះការ Refresh ក៏ផ្តាច់ការតភ្ជាប់មួយភ្លែតដែរ
    if (!open.size) countdown();
  });
}

module.exports = { alive, onIdle, touch };
