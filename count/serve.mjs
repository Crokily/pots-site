import { page } from './page.mjs';

const part = '(?:0|[1-9][0-9]{0,8})';
const VERSION = new RegExp(String.raw`^${part}\.${part}\.${part}(?:-next\.${part}\.g[0-9a-f]{7,40})?$`);
const DAILY_LIMIT = 5;
const reports = new Map();
let reportDay;

async function record(db, day, version) {
  const response = await fetch(`https://registry.npmjs.org/pi-durable-bot/${version}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 404) return 400;
  if (response.status !== 200) return 503;
  const release = await response.json();
  if (release?.name !== 'pi-durable-bot' || release.version !== version) return 503;

  await db.prepare(`
    INSERT INTO counts (day, version, count) VALUES (?, ?, 1)
    ON CONFLICT (day, version) DO UPDATE SET count = count + 1
  `).bind(day, version).run();
  return 204;
}

export async function onRequest({ request, env }) {
  const body = request.method === 'POST' ? await request.json().catch(() => null) : null;
  const now = Date.now();
  const day = (ago) => new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
  const today = day(0);
  if (reportDay !== today) {
    reports.clear();
    reportDay = today;
  }
  if (request.method === 'POST') {
    if (typeof body?.version !== 'string' || Object.keys(body).length !== 1 || !VERSION.test(body.version)) {
      return new Response(null, { status: 400 });
    }
    const ip = request.headers.get('CF-Connecting-IP');
    const used = reports.get(ip) ?? 0;
    if (used >= DAILY_LIMIT) return new Response(null, { status: 429 });

    // Reserve before awaiting npm so simultaneous reports share the same limit.
    reports.set(ip, used + 1);
    const status = await record(env.COUNT, today, body.version).catch(() => 503);
    if (status !== 204 && reportDay === today) {
      const remaining = reports.get(ip) - 1;
      if (remaining) reports.set(ip, remaining);
      else reports.delete(ip);
    }
    return new Response(null, { status });
  }

  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
  if (request.method === 'HEAD') return new Response(null, { headers });
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  const days = Array.from({ length: 8 }, (_, i) => day(i));
  const { results } = await env.COUNT.prepare('SELECT day, version, count FROM counts WHERE day BETWEEN ? AND ?')
    .bind(days.at(-1), days[0]).all();
  return new Response(page(days, results), { headers });
}
