// pots.sh/install.sh and pots.sh/install.ps1: the scripts that the release workflow of pi-durable-bot attached to its
// latest release, byte for byte. Cloudflare gets them, not the person's computer: that one may not reach GitHub.
// Their source: https://github.com/Crokily/pi-durable-bot/tree/main/scripts
const LATEST = 'https://github.com/Crokily/pi-durable-bot/releases/latest/download/';

const plain = (status, body, headers) => new Response(body, {
  status,
  headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers },
});

export const installer = (name) => async ({ request }) => {
  const { method } = request;
  if (method !== 'GET' && method !== 'HEAD') return plain(405, 'Use GET or HEAD.\n', { allow: 'GET, HEAD' });
  let script;
  try {
    // Nothing of the request goes to GitHub: not its headers, not its query.
    const from = await fetch(LATEST + name, { headers: { 'user-agent': 'pots.sh' }, signal: AbortSignal.timeout(15_000) });
    if (!from.ok) throw new Error(`GitHub answered ${from.status}`);
    if (from.headers.get('content-type')?.startsWith('text/html')) throw new Error('GitHub answered with a web page');
    script = await from.arrayBuffer(); // all of it before the first byte goes out: people pipe this into a shell
  } catch (error) {
    console.error(`${name}: ${error}`);
    return plain(502, method === 'HEAD' ? null : `pots.sh could not get ${name} from the latest Pots release. Try again in a minute.\n`, { 'cache-control': 'no-store' });
  }
  // no-cache: a new release is what the next person gets
  return plain(200, method === 'HEAD' ? null : script, { 'cache-control': 'no-cache', 'content-length': String(script.byteLength) });
};
