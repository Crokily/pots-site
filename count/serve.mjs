import { page } from './page.mjs';

const part = '(?:0|[1-9][0-9]{0,8})';
const VERSION = new RegExp(String.raw`^${part}\.${part}\.${part}(?:-next\.${part}\.g[0-9a-f]{7,40})?$`);

export async function onRequest({ request, env }) {
  const now = Date.now();
  const day = (ago) => new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
  if (request.method === 'POST') {
    const body = await request.json().catch(() => null);
    if (typeof body?.version !== 'string' || Object.keys(body).length !== 1 || !VERSION.test(body.version)) {
      return new Response(null, { status: 400 });
    }
    await env.COUNT.prepare(`
      INSERT INTO counts (day, version, count) VALUES (?, ?, 1)
      ON CONFLICT (day, version) DO UPDATE SET count = count + 1
    `).bind(day(0), body.version).run();
    return new Response(null, { status: 204 });
  }

  const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
  if (request.method === 'HEAD') return new Response(null, { headers });
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  const days = Array.from({ length: 8 }, (_, i) => day(i));
  const { results } = await env.COUNT.prepare('SELECT day, version, count FROM counts WHERE day BETWEEN ? AND ?')
    .bind(days.at(-1), days[0]).all();
  return new Response(page(days, results), { headers });
}
