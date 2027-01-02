import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { onRequest } from './serve.mjs';

function site(t) {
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
  return { db, ask, post: (version) => ask({ method: 'POST', body: JSON.stringify({ version }) }) };
}

test('POST counts each version on its UTC day and keeps only the totals', async (t) => {
  const { ask, db, post } = site(t);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T23:59:59Z') });
  const response = await ask({
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.1', cookie: 'foo=bar' },
    body: '{"version":"0.9.18"}',
  });
  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  await post('0.9.18');
  await post('0.9.18-next.640.gab12cd3');
  t.mock.timers.tick(1000);
  await post('0.9.18');
  assert.deepEqual(db.prepare('SELECT * FROM counts ORDER BY day, version').all().map(row => ({ ...row })), [
    { day: '2026-12-31', version: '0.9.18', count: 2 },
    { day: '2026-12-31', version: '0.9.18-next.640.gab12cd3', count: 1 },
    { day: '2027-01-01', version: '0.9.18', count: 1 },
  ]);
});

test('malformed JSON, extra fields, and non-Pots versions add nothing', async (t) => {
  const { ask, db, post } = site(t);
  for (const body of ['', '{', 'null', '{}', '"0.9.18"', '{"version":"0.9.18","name":"x"}']) {
    assert.equal((await ask({ method: 'POST', body })).status, 400);
  }
  for (const version of [18, null, ['0.9.18'], '', '0.9', '01.2.3', '0.9.18\n', '0.9.18-next.640.gxyz', '0.9.18+name', '<b>0.9.18</b>']) {
    assert.equal((await post(version)).status, 400);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM counts').get().n, 0);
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
