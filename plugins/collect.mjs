// Finds the public GitHub repositories with the topic `pots-plugin` and writes plugins/list.json, which build.mjs shows at /plugins.
//   GITHUB_TOKEN=$(gh auth token) node plugins/collect.mjs
// What people decide is in plugins/notes.json: repositories added by hand, our words for some, the commits we checked, and the GitHub IDs of repositories we took off the page.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TOPIC = 'pots-plugin';
const LIST = new URL('./list.json', import.meta.url), NOTES = new URL('./notes.json', import.meta.url);
const HOUR = 3600_000;
const IMAGE_BYTES = 2_500_000;

const REPO = `databaseId nameWithOwner name url description isArchived isPrivate stargazerCount owner { login }
  latestRelease { tagName } repositoryTopics(first: 30) { nodes { topic { name } } }
  defaultBranchRef { target { oid ... on Commit { committedDate } } }
  a: object(expression: "HEAD:README.md") { ... on Blob { text } }
  b: object(expression: "HEAD:readme.md") { ... on Blob { text } }`;

async function retry(attempt) {
  for (let tries = 3; ; tries--) {
    try { return await attempt(); } catch (error) {
      if (tries === 1) throw error;
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

const github = (query, variables, missingIsNull = false) => retry(async () => {
  const response = await fetch('https://api.github.com/graphql', { method: 'POST', signal: AbortSignal.timeout(60_000),
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` }, body: JSON.stringify({ query, variables }) });
  const { data, errors, message } = await response.json();
  const real = (errors ?? []).filter((e) => !(missingIsNull && e.type === 'NOT_FOUND'));
  if (!response.ok || real.length || !data) throw new Error(`GitHub: ${response.status} ${message ?? JSON.stringify(real)}`);
  return data;
});

async function search() {
  const found = [];
  for (let after = null; ;) {
    const { search: page } = await github(`query($q: String!, $after: String) { search(type: REPOSITORY, query: $q, first: 50, after: $after) {
      pageInfo { hasNextPage endCursor } nodes { ... on Repository { ${REPO} } } } }`, { q: `topic:${TOPIC} is:public`, after });
    found.push(...page.nodes);
    if (!page.pageInfo.hasNextPage) return found;
    after = page.pageInfo.endCursor;
  }
}

async function byName(repo) {
  const [owner, name] = repo.split('/');
  return (await github(`query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${REPO} } }`, { owner, name }, true)).repository;
}

const hasTopic = (r) => r.repositoryTopics.nodes.some((n) => n.topic.name === TOPIC);

// The first picture in the README that is a file of the repository, by its path. Logos, badges and drawings are not pictures of the plugin.
export function pictures(readme, repo) {
  const sources = [...readme.slice(0, 200_000).matchAll(/!\[[^\]]{0,300}\]\(\s{0,9}<?([^)\s>]{1,500})|<img[^>]{1,500}?src=["']([^"']{1,500})["']/g)].map((m) => m[1] ?? m[2]);
  const own = new RegExp(`^https://(?:raw\\.githubusercontent\\.com/${repo}/|github\\.com/${repo}/(?:raw|blob)/)(?:refs/heads/)?[^/]+/`, 'i');
  return sources.map((s) => s.replace(own, '').replace(/[?#].*$/, '').replace(/^(?:\.?\/)+/, ''))
    .filter((s) => !/^[a-z]+:|\.\.\//i.test(s) && /\.(?:png|jpe?g|webp)$/i.test(s) && !/logo|icon|badge|avatar/i.test(s));
}

// Its address, null when there is none, or undefined when GitHub did not say: then the next run asks again.
async function picture(r, commit) {
  try { return await findPicture(r, commit); } catch { return undefined; }
}
async function findPicture(r, commit) {
  for (const path of pictures(r.a?.text ?? r.b?.text ?? '', r.nameWithOwner).slice(0, 3)) {
    const url = `https://raw.githubusercontent.com/${r.nameWithOwner}/${commit}/${path}`;
    const answer = await retry(async () => {
      const got = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30_000) });
      if (!got.ok && got.status !== 404) throw new Error(`${url}: ${got.status}`);
      return got;
    });
    const bytes = Number(answer.headers.get('content-length'));
    if (answer.ok && /^image\//.test(answer.headers.get('content-type') ?? '') && bytes > 0 && bytes <= IMAGE_BYTES) return url;
  }
  return null;
}

async function collect(old, notes) {
  const found = new Map((await search()).filter(hasTopic).map((r) => [r.databaseId, r]));
  // GitHub's search can miss a repository for a while, so one that was on the page leaves it only when the repository itself says so.
  for (const p of old) if (!found.has(p.id)) {
    const r = await byName(p.repo);
    if (r && hasTopic(r)) found.set(r.databaseId, r);
  }
  for (const repo of notes.added) {
    const r = await byName(repo);
    if (r) found.set(r.databaseId, r);
  }
  const plugins = [];
  for (const r of found.values()) {
    const commit = r.defaultBranchRef?.target.oid;
    if (!commit || r.isArchived || r.isPrivate || notes.hidden.includes(r.databaseId)) continue;
    const before = old.find((p) => p.id === r.databaseId && p.commit === commit && p.image !== undefined);
    plugins.push({ id: r.databaseId, repo: r.nameWithOwner, name: r.name, by: r.owner.login, url: r.url, text: notes.texts[r.nameWithOwner] ?? r.description ?? '', stars: r.stargazerCount,
      version: r.latestRelease?.tagName ?? null, updated: r.defaultBranchRef.target.committedDate.slice(0, 10), commit, image: before ? before.image : await picture(r, commit) });
  }
  return plugins.sort((a, b) => b.updated.localeCompare(a.updated) || a.repo.localeCompare(b.repo));
}

// Each new list.json is one build of the site, and Cloudflare Pages Free has 500 a month.
// So new stars and dates wait until the last list is a day old. A plugin that comes or goes does not wait, nor does new code in one we checked,
// because its label says so; but once the list has changed 400 times in 30 days, they wait too.
const ENOUGH_BUILDS = 400;
export function worthABuild(old, now, checked, hoursSinceLast, builds) {
  const news = (list) => list.map((p) => `${p.id} ${checked[p.repo]?.commit === p.commit}`).sort().join();
  if (JSON.stringify(old) === JSON.stringify(now)) return false;
  return hoursSinceLast >= 23.5 || (news(old) !== news(now) && builds < ENOUGH_BUILDS);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const last = existsSync(LIST) ? JSON.parse(readFileSync(LIST, 'utf8')) : { at: 0, builds: [], plugins: [] };
  const builds = last.builds.filter((at) => Date.now() - new Date(at) < 30 * 24 * HOUR);
  const notes = JSON.parse(readFileSync(NOTES, 'utf8'));
  const plugins = await collect(last.plugins, notes);
  const write = worthABuild(last.plugins, JSON.parse(JSON.stringify(plugins)), notes.checked, (Date.now() - new Date(last.at)) / HOUR, builds.length);
  const at = new Date().toISOString();
  if (write) writeFileSync(LIST, JSON.stringify({ at, builds: [...builds, at], plugins }, null, 1) + '\n');
  console.log(`${plugins.length} plugins; ${write ? 'wrote' : 'kept'} plugins/list.json`);
}
