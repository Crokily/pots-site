import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { onRequest } from './serve.mjs';

const stable = '0.9.17';
const next = '0.9.18-next.646.g5d932a9';

function site(t) {
  const npm = t.mock.method(globalThis, 'fetch', async (url) => {
    for (const version of [stable, next]) {
      if (url === `https://registry.npmjs.org/pi-durable-bot/${version}`) {
        return Response.json({ name: 'pi-durable-bot', version });
      }
    }
    return new Response(null, { status: 404 });
  });
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  // Run the Function's D1 statements against SQLite.
  const COUNT = {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...values) => ({
        run: () => statement.run(...values),
        all: () => ({ results: statement.all(...values) }),
      }) };
    },
  };
  const ask = (init) => onRequest({ request: new Request('https://pots.sh/count', init), env: { COUNT } });
  const post = (version, ip = '192.0.2.1') => ask({
    method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ version }),
  });
  return { db, ask, post, npm };
}

test('POST counts each version on its UTC day and keeps only the totals', async (t) => {
  const { ask, db, post, npm } = site(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T23:59:59Z') });
  const response = await ask({
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.1', cookie: 'foo=bar' },
    body: JSON.stringify({ version: stable }),
  });
  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  const lookup = new Request(...npm.mock.calls[0].arguments);
  assert.equal(lookup.headers.has('cf-connecting-ip'), false);
  assert.equal(lookup.headers.has('cookie'), false);
  await post(stable);
  await post(next);
  t.mock.timers.tick(1000);
  await post(stable);
  assert.deepEqual(db.prepare('SELECT * FROM counts ORDER BY day, version').all().map(row => ({ ...row })), [
    { day: '2026-12-31', version: stable, count: 2 },
    { day: '2026-12-31', version: next, count: 1 },
    { day: '2027-01-01', version: stable, count: 1 },
  ]);
});

test('malformed JSON, extra fields, and non-Pots versions add nothing', async (t) => {
  const { ask, db, post, npm } = site(t);
  for (const body of ['', '{', 'null', '{}', '"0.9.18"', '{"version":"0.9.18","name":"x"}']) {
    assert.equal((await ask({ method: 'POST', body })).status, 400);
  }
  for (const version of [18, null, ['0.9.18'], '', '0.9', '01.2.3', '0.9.18\n', '0.9.18-next.640.gxyz', '0.9.18+name', '<b>0.9.18</b>']) {
    assert.equal((await post(version)).status, 400);
  }
  assert.equal(npm.mock.callCount(), 0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM counts').get().n, 0);
});

test('POST rejects unpublished versions and asks Pots to retry when npm cannot confirm a release', async (t) => {
  const { post, db, npm } = site(t);
  assert.equal((await post('9.9.9')).status, 400);
  assert.equal((await post('9.9.9-next.641.gab12cd3')).status, 400);
  for (const fail of [
    () => { throw new TypeError('no network'); },
    () => new Response(null, { status: 429 }),
    () => new Response(null, { status: 502 }),
    () => new Response('<html>'),
    () => Response.json({ name: 'pi-durable-bot', version: next }),
    () => Response.json({ name: 'another-package', version: stable }),
  ]) {
    npm.mock.mockImplementationOnce(fail);
    assert.equal((await post(stable)).status, 503);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM counts').get().n, 0);
  assert.equal((await post(stable)).status, 204);
});

test('one address can count five Pots across versions per UTC day, even with simultaneous reports', async (t) => {
  const { post, db, npm } = site(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-02T23:59:59Z') });
  const reports = await Promise.all(Array.from({ length: 12 }, (_, i) => post(i % 2 ? next : stable, '192.0.2.2')));
  assert.equal(reports.filter(r => r.status === 204).length, 5);
  assert.equal(reports.filter(r => r.status === 429).length, 7);
  assert.equal(db.prepare('SELECT sum(count) AS n FROM counts').get().n, 5);
  assert.equal(npm.mock.callCount(), 5);
  assert.equal((await post(stable, '192.0.2.3')).status, 204);
  t.mock.timers.tick(1000);
  assert.equal((await post(stable, '192.0.2.2')).status, 204);
  assert.equal(db.prepare("SELECT count FROM counts WHERE day = '2027-01-03'").get().count, 1);
});

test('a failed write leaves room for a retry', async (t) => {
  const { db, post } = site(t);
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON counts BEGIN SELECT RAISE(ABORT, 'write failed'); END");
  assert.equal((await post(stable, '192.0.2.4')).status, 503);
  db.exec('DROP TRIGGER fail');
  for (let i = 0; i < 5; i++) assert.equal((await post(stable, '192.0.2.4')).status, 204);
  assert.equal(db.prepare('SELECT count FROM counts').get().count, 5);
});

test('GET separates today from the last seven complete days and shows versions for both days', async (t) => {
  const { db, ask } = site(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-02T00:00:01Z') });
  db.exec(`INSERT INTO counts VALUES
    ('2026-12-25', '0.9.15', 1000),
    ('2026-12-26', '0.9.16', 7),
    ('2026-12-31', '0.9.17', 12),
    ('2027-01-01', '0.9.17', 14),
    ('2027-01-01', '0.9.18-next.640.gab12cd3', 3),
    ('2027-01-02', '0.9.17', 4),
    ('2027-01-02', '0.9.18', 1)`);
  const response = await ask();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html/);
  const text = (await response.text()).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /17 Pots ran yesterday 1 Jan 2027 UTC · 5 more than 31 Dec/);
  assert.match(text, /26 Dec 7 27 Dec 0 28 Dec 0 29 Dec 0 30 Dec 0 31 Dec 12 1 Jan 17/);
  assert.match(text, /Yesterday Today so far 0\.9\.17 14 4 0\.9\.18-next\.640\.gab12cd3 3 0 0\.9\.18 0 1/);
  assert.doesNotMatch(text, /25 Dec|0\.9\.16/);
});

test('GET works before the first report', async (t) => {
  const { ask } = site(t);
  const html = await (await ask()).text();
  assert.match(html, /No versions reported/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});
