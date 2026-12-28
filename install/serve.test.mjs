// node --test install/serve.test.mjs
// ORIGIN=https://<preview>.pots-site.pages.dev node --test install/serve.test.mjs   also asks that deployment, and compares with GitHub
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { afterEach, test } from 'node:test';
import { installer } from './serve.mjs';

const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });
const ask = (name, init, query = '') => installer(name)({ request: new Request(`https://pots.sh/${name}${query}`, init) });

for (const name of ['install.sh', 'install.ps1']) {
  const latest = `https://github.com/Crokily/pi-durable-bot/releases/latest/download/${name}`;

  test(`${name}: GET and HEAD give the asset, and nothing of the request reaches GitHub`, async () => {
    const bytes = new Uint8Array([35, 33, 0, 255, 13, 10]);
    const calls = [];
    globalThis.fetch = async (url, init) => { calls.push([String(url), init.headers]); return new Response(bytes); };
    const init = { headers: { authorization: 'x', cookie: 'x', 'x-forwarded-host': 'evil.example' } };
    const get = await ask(name, init, '?url=https://evil.example/');
    assert.equal(get.status, 200);
    assert.equal(get.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.deepEqual(new Uint8Array(await get.arrayBuffer()), bytes);
    const head = await ask(name, { ...init, method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), '6');
    assert.equal(head.body, null);
    assert.deepEqual(calls, Array(2).fill([latest, { 'user-agent': 'pots.sh' }]));
  });

  test(`${name}: 502 when GitHub fails, breaks off or sends a web page, 405 for other methods`, async (t) => {
    t.mock.method(console, 'error', () => {});
    const brokenOff = () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(3)); c.error(new Error('reset')); } }));
    const webPage = () => new Response('<html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    for (const github of [() => new Response('no', { status: 404 }), () => { throw new TypeError('no network'); }, brokenOff, webPage]) {
      globalThis.fetch = async () => github();
      const res = await ask(name);
      assert.equal(res.status, 502);
      assert.match(await res.text(), /^pots\.sh could not get install\.(sh|ps1) /);
      const head = await ask(name, { method: 'HEAD' });
      assert.equal(head.status, 502);
      assert.equal(head.body, null);
    }
    globalThis.fetch = () => assert.fail('asked GitHub');
    const post = await ask(name, { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.headers.get('allow'), 'GET, HEAD');
  });

  test(`${name}: the deployment at ORIGIN`, { skip: !process.env.ORIGIN && 'no ORIGIN' }, async (t) => {
    const url = new URL(name, process.env.ORIGIN);
    const sha = async (res) => createHash('sha256').update(new Uint8Array(await res.arrayBuffer())).digest('hex');
    const get = await fetch(url, { redirect: 'manual' });
    assert.equal(get.status, 200);
    assert.equal(get.headers.get('location'), null);
    assert.equal(get.headers.get('content-type'), 'text/plain; charset=utf-8');
    const github = await fetch(latest);
    assert.equal(github.status, 200);
    const served = await sha(get);
    assert.equal(served, await sha(github));
    t.diagnostic(`${github.url.split('?')[0]} sha256 ${served}`);
    const head = await fetch(url, { method: 'HEAD', redirect: 'manual' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('location'), null);
    assert.equal((await fetch(url, { method: 'POST', redirect: 'manual' })).status, 405);
  });
}
