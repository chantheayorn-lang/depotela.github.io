'use strict';
// បិទ server ពេលបិទទំព័រ
const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./helpers');

const wait = ms => new Promise(r => setTimeout(r, ms));
const env = { AUTO_EXIT: '1', AUTO_EXIT_MS: '300' };

// ការតភ្ជាប់មួយ = ទំព័រដែលកំពុងបើក
async function openPage(base) {
  const stop = new AbortController();
  const r = await fetch(base + '/api/alive', { signal: stop.signal });
  return { status: r.status, close: () => stop.abort() };
}
const running = (server, ms) => Promise.race([server.exited.then(() => false), wait(ms).then(() => true)]);

test('បិទទំព័រទាំងអស់ server បិទ; Refresh ឬនៅមានទំព័រផ្សេង server នៅដំណើរការ', async () => {
  const server = await startServer(env);
  try {
    const first = await openPage(server.base);
    assert.strictEqual(first.status, 200);
    const second = await openPage(server.base);
    first.close();
    assert.strictEqual(await running(server, 600), true);
    second.close();
    const reloaded = await openPage(server.base);
    assert.strictEqual(await running(server, 600), true);
    reloaded.close();
    assert.strictEqual(await running(server, 5000), false);
  } finally {
    await server.stop();
  }
});

test('មិនបានកំណត់ AUTO_EXIT ឬប្រើ LAN៖ បិទទំព័រ server នៅដំណើរការ', async () => {
  for (const extra of [{ AUTO_EXIT: '' }, { ...env, HOST: '0.0.0.0' }]) {
    const server = await startServer(extra);
    try {
      const page = await openPage(server.base);
      assert.strictEqual(page.status, 204);
      assert.strictEqual(await running(server, 600), true);
    } finally {
      await server.stop();
    }
  }
});
