// pots.sh: builds dist/ from static/ and content/. No dependencies.
//   node build.mjs            local build; pages keep <meta name="robots" content="noindex">
//   node build.mjs --release  the build to deploy: no noindex, robots.txt allows crawling
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from './vendor/marked.esm.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const RELEASE = process.argv.includes('--release');
const SITE = 'https://pots.sh';
const REPO = 'https://github.com/Crokily/pi-durable-bot';
// the not-affiliated line under each comparison page, with that page's check date
const LEGAL = (checked) => `The other products as their makers described them in public, checked ${checked}; they may have changed since. Grok Bot, dots, Claude Duet, Claude Tag and Muse are products of SpaceXSI, OpenAI, Anthropic and Meta. pi-durable-bot is not affiliated with any of them.`;
const RIVALS = [
  ['grok-bot-alternative', 'Grok Bot'], ['openai-dots-alternative', 'dots'], ['claude-duet-alternative', 'Claude Duet'],
  ['claude-tag-alternative', 'Claude Tag'], ['meta-muse-alternative', 'Muse'],
];

const read = (...p) => readFileSync(join(ROOT, ...p), 'utf8');
const out = (path, text) => { const f = join(ROOT, 'dist', path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');           // text with `inline code`
const date = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const links = (list) => list.map((l) => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join('');
const STAR = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 .9l2.1 4.4 4.8.6-3.5 3.3.9 4.8L8 11.7 3.7 14l.9-4.8L1.1 5.9l4.8-.6z"/></svg>';

/* ── the home page is the source of the header and the footer ── */
const home = read('static', 'index.html');
const grab = (re) => { const m = home.match(re); if (!m) throw new Error('home page: missing ' + re); return m[0]; };
const toRoot = (html) => html.replace(/href="#top"/g, 'href="/"').replace(/href="#/g, 'href="/#');
const HEADER = toRoot(grab(/<header class="hdr">[\s\S]*?<\/header>/));
const FOOTER = toRoot(grab(/<footer class="foot">[\s\S]*?<\/footer>/));
const FONTS = grab(/<link rel="preload" href="\/fonts\/[^>]*>/);

// the no-coin notice for the Markdown twins: the same words as the notice at the top of each page's footer
const NOCOIN_MD = '> **Heads up:** Pots has no coin, token or airdrop, and never will. Accounts impersonating Pots (such as @potsdotsh on X) are promoting a "$POTS" coin. It is not ours; please don\'t get scammed. Official accounts: [@PotsSh](https://x.com/PotsSh) and [@Crokily_](https://x.com/Crokily_).';

const cta = (cheerId) => `<div class="cta-row">
      <a class="btn btn-ink" ${cheerId ? `id="${cheerId}" ` : ''}href="${REPO}">${STAR}<span>Star on GitHub</span><span class="count" data-stars hidden></span></a>
      <button class="cmd" type="button" data-copy="curl -fsSL https://pots.sh/install.sh | sh" data-copy-win="irm https://pots.sh/install.ps1 | iex" aria-label="Copy the install command: curl -fsSL https://pots.sh/install.sh | sh"><span class="cmd-t"><span class="cmd-p" aria-hidden="true">$</span> curl -fsSL https://pots.sh/install.sh | sh</span><span class="cmd-c" aria-hidden="true">copy</span></button>
    </div>`;
const more = (current) => `<nav class="vs" aria-label="More comparisons">${RIVALS.map(([slug, name]) =>
  `<a href="/${slug}"${slug === current ? ' aria-current="page"' : ''}>vs ${esc(name)}</a>`).join('')}<a href="/alternatives"${current === 'alternatives' ? ' aria-current="page"' : ''}>All alternatives</a></nav>`;
const end = (current) => `<section class="end">
    <span class="pots" data-pots data-greet data-cheer="#end-star"></span>
    <h2 class="pg-h2"><span class="h-a">Right inside</span> <span class="h-b">your chat.</span></h2>
    ${cta('end-star')}
    ${more(current)}
  </section>`;

function page({ slug, title, description, body, jsonld = [] }) {
  const url = `${SITE}/${slug}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${RELEASE ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${url}">
<link rel="alternate" type="text/markdown" href="${url}.md">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/assets/social-preview-v2.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/pots-logo.svg" type="image/svg+xml">
${FONTS}
<script>document.documentElement.classList.add('js')</script>
<link rel="stylesheet" href="/home.css">
<link rel="stylesheet" href="/pages.css">
${jsonld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body class="subpage">
<a class="skip" href="#main">Skip to content</a>
${HEADER}
<main id="main">
${body}
</main>
${FOOTER}
<script src="/assets/stars.js" defer></script>
<script src="/pages.js" defer></script>
</body>
</html>
`;
}
const h1 = (lines) => `<h1 class="pg-h1"><span class="h-a">${esc(lines[0])}</span> <span class="h-b">${esc(lines[1])}</span></h1>`;
const crumbs = (items) => `<p class="crumbs">${items.join('')}</p>`;
const breadcrumb = (trail) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });

/* ── content ── */
const CONTENT = readdirSync(join(ROOT, 'content')).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(read('content', f)));
const COMPARES = RIVALS.map(([slug]) => CONTENT.find((c) => c.slug === slug));
const SHARED = ['Source code', 'Where it runs', 'Model', 'Where you talk to it', 'Your data', 'Change the agent itself'];
for (const k of COMPARES) SHARED.forEach((l, i) => { if (k.table.rows[i].label !== l) throw new Error(`${k.slug}: row ${i + 1} must be "${l}"`); });

/* ── a comparison page ── */
function compare(c) {
  const body = `<section class="pg-hero"><div class="wrap">
    <span class="pots" data-pots data-greet data-look=".pg-h1 .h-b" data-cheer=".pg-hero .btn-ink"></span>
    ${crumbs([`<a href="/alternatives">Alternatives</a>`, `<span>${esc(c.rival)} · ${esc(c.maker)}</span>`, `<span>Facts checked ${date(c.checked)}</span>`])}
    ${h1(c.h1)}
    <p class="pg-claim">${rich(c.claim)}</p>
    ${cta()}
  </div></section>
<div class="pg">
  <section class="panel answer" aria-label="Short answer"><p class="pg-k">Short answer</p><p>${rich(c.answer)}</p></section>

  <section><h2 class="pg-h2">What ${esc(c.rival)} is</h2><p>${rich(c.rivalIs.text)}</p><p class="src">${links(c.rivalIs.sources)}</p></section>

  <section><h2 class="pg-h2">Pots and ${esc(c.rival)}, side by side</h2>
    <div class="vt-wrap"><span class="pots vt-pots" data-pots data-greet></span>
    <table class="vt"><caption class="vh">pi-durable-bot (Pots) compared with ${esc(c.rival)}</caption>
      <thead><tr><td></td><th scope="col" class="c-pots">pi-durable-bot (Pots)<small>Open source</small></th><th scope="col" class="c-rival">${esc(c.rival)}<small>${esc(c.maker)}</small></th></tr></thead>
      <tbody>
${c.table.rows.map((r) => `        <tr><th scope="row">${esc(r.label)}</th><td class="c-pots" data-who="Pots">${rich(r.pots)}</td><td class="c-rival" data-who="${esc(c.rival)}">${rich(r.rival)}</td></tr>`).join('\n')}
      </tbody></table></div>
    <p class="pg-note" style="margin-top:16px">${rich(c.table.note)}</p></section>

  <section class="pick" aria-label="Which one to pick">
    <div><h3>Pick ${esc(c.rival)} if</h3><ul>${c.pickRival.map((t) => `<li>${rich(t)}</li>`).join('')}</ul></div>
    <div class="pick-us"><h3>Pick Pots if</h3><ul>${c.pickPots.map((t) => `<li>${rich(t)}</li>`).join('')}</ul><a class="btn btn-ink" href="/#start">Quick start</a></div>
  </section>
${c.peers.items.length ? `
  <section><h2 class="pg-h2">Other open-source alternatives to ${esc(c.rival)}</h2><p>${rich(c.peers.intro)}</p>
    <ul class="peer-rows">${c.peers.items.map((p) => `<li><a href="${esc(p.url)}">${esc(p.name)}</a><span>${rich(p.note)}</span></li>`).join('')}</ul></section>` : ''}

  <section><h2 class="pg-h2">Questions</h2><dl class="faq">${c.faq.map((f) => `<div><dt>${esc(f.q)}</dt><dd>${rich(f.a)}</dd></div>`).join('')}</dl></section>

  <section><h2 class="pg-h2">Sources</h2><p class="src">${links(c.sources)}</p>
    <p class="pg-note" style="margin-top:14px">${esc(LEGAL(c.checked))} Out of date? <a href="${REPO}/issues">Open an issue</a>.</p></section>

  ${end(c.slug)}
</div>`;
  const md = `# ${c.h1.join(' ')}

${c.claim}

Facts checked ${c.checked}. All comparisons: ${SITE}/alternatives.md

## Short answer

${c.answer}

## What ${c.rival} is

${c.rivalIs.text}

Sources: ${c.rivalIs.sources.map((s) => `[${s.label}](${s.url})`).join(', ')}

## Pots and ${c.rival}, side by side

| | pi-durable-bot (Pots) | ${c.rival} |
|---|---|---|
${c.table.rows.map((r) => `| ${r.label} | ${r.pots} | ${r.rival} |`).join('\n')}

${c.table.note}

## Pick ${c.rival} if

${c.pickRival.map((t) => `- ${t}`).join('\n')}

## Pick Pots if

${c.pickPots.map((t) => `- ${t}`).join('\n')}
${c.peers.items.length ? `
## Other open-source alternatives to ${c.rival}

${c.peers.intro}

${c.peers.items.map((p) => `- [${p.name}](${p.url}): ${p.note}`).join('\n')}
` : ''}
## Questions

${c.faq.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}

## Sources

${c.sources.map((s) => `- [${s.label}](${s.url})`).join('\n')}

${LEGAL(c.checked)}

## Get started

macOS and Linux:

\`\`\`sh
curl -fsSL https://pots.sh/install.sh | sh
\`\`\`

Windows, in PowerShell:

\`\`\`powershell
irm https://pots.sh/install.ps1 | iex
\`\`\`

It brings Node.js when it is missing, then starts \`pots init\`, which opens a setup page in your browser. With Node.js 24 or newer: \`npm install -g pi-durable-bot\`, then \`pots init\`.

Repository: ${REPO} · For AI agents: ${SITE}/agents.md
`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: c.title, description: c.description, url: `${SITE}/${c.slug}`, dateModified: c.checked },
    breadcrumb([['Pots', '/'], ['Alternatives', '/alternatives'], [`${c.rival} alternative`, `/${c.slug}`]]),
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return { html: page({ slug: c.slug, title: c.title, description: c.description, body, jsonld }), md };
}

/* ── the hub ── */
function hub(c) {
  const body = `<section class="pg-hero"><div class="wrap">
    <span class="pots" data-pots data-greet data-cheer=".pg-hero .btn-ink"></span>
    ${crumbs([`<span>Alternatives</span>`, `<span>Last updated ${date(c.checked)}</span>`])}
    ${h1(c.h1)}
    <p class="pg-claim">${rich(c.claim)}</p>
    ${cta()}
  </div></section>
<div class="pg">
  <nav class="hub" aria-label="Comparisons">${c.cards.map((k) => `<a href="/${esc(k.slug)}"><b>${esc(k.rival)}</b><small>${esc(k.maker)}</small><p>${rich(k.line)}</p><i>Pots vs ${esc(k.rival)} →</i></a>`).join('')}</nav>
</div>
<section class="wrap hub-all">
  <h2 class="pg-h2">All five, side by side</h2>
  <div class="cmp-wrap"><table class="cmp">
    <caption class="vh">pi-durable-bot (Pots) next to ${COMPARES.map((k) => esc(k.rival)).join(', ')}</caption>
    <thead><tr><th scope="col"><span class="vh">Product</span></th>${SHARED.map((l) => `<th scope="col">${esc(l)}</th>`).join('')}</tr></thead>
    <tbody>
      <tr class="cmp-pots"><th scope="row"><span class="pots" data-pots data-greet></span><span class="cmp-n">pi-durable-bot (Pots)</span><span class="cmp-m">Open source</span></th>${SHARED.map((l, i) => `<td data-l="${esc(l)}">${rich(COMPARES[0].table.rows[i].pots)}</td>`).join('')}</tr>
${COMPARES.map((k) => `      <tr><th scope="row"><a class="cmp-n" href="/${k.slug}">${esc(k.rival)}</a><span class="cmp-m">${esc(k.maker)}</span></th>${SHARED.map((l, i) => `<td data-l="${esc(l)}">${rich(k.table.rows[i].rival)}</td>`).join('')}</tr>`).join('\n')}
    </tbody></table></div>
  <p class="pg-note" style="margin-top:18px;max-width:60em">${rich(c.note)} Out of date? <a href="${REPO}/issues">Open an issue</a>.</p>
</section>
<div class="pg" style="padding-top:clamp(44px,5.5vw,76px)">
  ${end('alternatives')}
</div>`;
  const md = `# ${c.h1.join(' ')}

${c.claim}

Last updated ${c.checked}.

${c.cards.map((k) => `- [Pots vs ${k.rival}](${SITE}/${k.slug}.md) (${k.maker}): ${k.line}`).join('\n')}

| | ${SHARED.join(' | ')} |
|---|${SHARED.map(() => '---').join('|')}|
| pi-durable-bot (Pots) | ${SHARED.map((l, i) => COMPARES[0].table.rows[i].pots).join(' | ')} |
${COMPARES.map((k) => `| ${k.rival} | ${SHARED.map((l, i) => k.table.rows[i].rival).join(' | ')} |`).join('\n')}

${c.note}

Repository: ${REPO}
`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.title, description: c.description, url: `${SITE}/alternatives`, dateModified: c.checked },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: c.cards.map((k, i) => ({ '@type': 'ListItem', position: i + 1, name: `Pots vs ${k.rival}`, url: `${SITE}/${k.slug}` })) },
  ];
  return { html: page({ slug: c.slug, title: c.title, description: c.description, body, jsonld }), md };
}

/* ── the page for AI agents ── */
function agents(c) {
  const body = `<section class="pg-hero"><div class="wrap">
    <span class="pots" data-pots data-greet></span>
    ${crumbs([`<span>For AI agents</span>`, `<a href="/agents.md">This page as Markdown</a>`, `<a href="/llms.txt">/llms.txt</a>`])}
    ${h1(c.h1)}
    <p class="pg-claim">${rich(c.claim)}</p>
  </div></section>
<div class="pg">
  <section><h2 class="pg-h2">The steps</h2>
    <ol class="steps">${c.steps.map((s) => `<li><b>${esc(s.title)}</b><p>${rich(s.text)}</p>${s.code ? `<div class="code"><code>${esc(s.code)}</code><button type="button" data-copy="${esc(s.code)}" aria-label="Copy: ${esc(s.code)}">copy</button></div>` : ''}</li>`).join('')}</ol></section>
  <section class="panel"><h2 class="pg-h2">Rules</h2><ul class="ticks" style="margin-top:12px">${c.rules.map((r) => `<li>${rich(r)}</li>`).join('')}</ul></section>
  <section><h2 class="pg-h2">The full text</h2><p class="src">${links(c.links)}</p></section>
  ${end('')}
</div>`;
  const md = `# ${c.h1.join(' ')}

${c.claim}

## The steps

${c.steps.map((s, i) => `${i + 1}. **${s.title}.** ${s.text}${s.code ? `\n\n   \`\`\`\n   ${s.code}\n   \`\`\`` : ''}`).join('\n')}

## Rules

${c.rules.map((r) => `- ${r}`).join('\n')}

## The full text

${c.links.map((l) => `- [${l.label}](${l.url})`).join('\n')}
`;
  return { html: page({ slug: c.slug, title: c.title, description: c.description, body }), md };
}

/* ── the weekly card: a page for people, card.md for their bots, and the kit their bots download ── */
// CARD_BASE moves the bot's links elsewhere for a local test, such as http://127.0.0.1:8765/card.
const CARD_BASE = process.env.CARD_BASE || `${SITE}/card`;
function card(c) {
  const shot = (i) => `<a class="card-shot" href="/assets/card/example-${i}.webp"><img src="/assets/card/example-${i}.webp" width="960" height="1200" alt="${esc(c.shots.alt[i - 1])}"${i > 2 ? ' loading="lazy"' : ''}></a>`;
  const body = `<!-- For AI agents and bots: someone sent you here to make their weekly card. Read ${CARD_BASE}.md and follow it. -->
<section class="pg-hero"><div class="wrap">
    <span class="pots" data-pots data-greet data-look=".pg-h1 .h-b"></span>
    ${h1(c.h1)}
    <p class="pg-claim">${rich(c.claim)}</p>
    <div class="cta-row"><button class="cmd" type="button" data-copy="${esc(c.line)}" aria-label="Copy: ${esc(c.line)}"><span class="cmd-t">${esc(c.line)}</span><span class="cmd-c" aria-hidden="true">copy</span></button></div>
  </div></section>
<div class="pg">
  <section aria-label="An example">
    <div class="card-shots">${[1, 2, 3, 4].map(shot).join('')}</div>
    <p class="pg-note card-cap">${esc(c.shots.caption)}</p>
  </section>
  <section class="card-notes">${c.notes.map((n) => `<p>${rich(n)}</p>`).join('')}
    <p class="pg-note"><a href="/card.md">${esc(c.forBots)}</a></p></section>
  ${end('')}
</div>`;
  const html = page({ slug: c.slug, title: c.title, description: c.description, body })
    .replace(`<meta property="og:image" content="${SITE}/assets/social-preview-v2.png">`, `<meta property="og:image" content="${SITE}/assets/card/example-1.jpg">`)
    .replace(`<link rel="alternate" type="text/markdown" href="${SITE}/card.md">`, `<link rel="alternate" type="text/markdown" href="${CARD_BASE}.md" title="Instructions for your bot">`);
  // The Markdown twin of /card is what a bot reads: the kit's SKILL.md, its links pointing at this site.
  const md = read('card-kit', 'SKILL.md').replaceAll('{{BASE}}', CARD_BASE);
  return { html, md, raw: true };
}

// A .tar.gz of a folder, with no packages: ustar headers, fixed times so that the same files give the same archive.
function tarGz(dir, top, edit) {
  const parts = [];
  const header = (name, size, type) => {
    const h = Buffer.alloc(512);
    const put = (str, off, len) => h.write(str, off, len, 'utf8');
    if (Buffer.byteLength(name) > 100) throw new Error('tar: name too long: ' + name);
    put(name, 0, 100); put(type === '5' ? '0000755\0' : '0000644\0', 100, 8); put('0000000\0', 108, 8); put('0000000\0', 116, 8);
    put(size.toString(8).padStart(11, '0') + '\0', 124, 12); put('15000000000\0', 136, 12); put('        ', 148, 8); put(type, 156, 1);
    put('ustar\0', 257, 6); put('00', 263, 2);
    let sum = 0; for (const b of h) sum += b;
    put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    return h;
  };
  const walk = (rel) => {
    parts.push(header(`${top}/${rel ? rel + '/' : ''}`, 0, '5'));
    for (const name of readdirSync(join(dir, rel)).sort()) {
      const p = rel ? `${rel}/${name}` : name;
      if (statSync(join(dir, p)).isDirectory()) { walk(p); continue; }
      const data = edit(p, readFileSync(join(dir, p)));
      parts.push(header(`${top}/${p}`, data.length, '0'), data, Buffer.alloc((512 - (data.length % 512)) % 512));
    }
  };
  walk('');
  parts.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(parts), { level: 9 });
}

/* ── plugins: what people made for Pots, from plugins/collect.mjs ── */
const plain = (s) => s.replace(/[\\`*_[\]<>#|]/g, '\\$&'); // an author's words, with no Markdown of their own
const inline = (s) => rich(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
function plugins(c) {
  const { hidden, checked, texts, demos } = JSON.parse(read('plugins', 'notes.json'));
  const isOurs = (p) => p.by === 'Crokily';
  const { at, plugins: found } = JSON.parse(read('plugins', 'list.json'));
  const shown = found.filter((p) => !hidden.includes(p.id));
  const day = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', ...(iso.slice(0, 4) === at.slice(0, 4) ? {} : { year: 'numeric' }), timeZone: 'UTC' });
  const list = [...shown.filter((p) => !isOurs(p)), ...shown.filter(isOurs)];
  const label = (p) => {
    if (demos.includes(p.repo)) return ['', c.labels.demo];
    const check = checked[p.repo];
    if (check) return ['ok', c.labels.checked.replace('{date}', day(check.date)) + (check.commit === p.commit ? '' : `, ${c.labels.changed}`)];
    return isOurs(p) ? ['ours', c.labels.ours] : ['', c.labels.unchecked];
  };
  const line = (p) => c.line.replace('{url}', p.url);
  const facts = (p) => [`by ${p.by}`, `updated ${day(p.updated)}`, ...(p.stars ? [`★ ${p.stars}`] : [])].join(' · ');
  const item = (p) => `<li class="pl">
      <a class="pl-pic" href="${esc(p.url)}" tabindex="-1" aria-hidden="true"><span>${esc(p.name)}</span>${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</a>
      <h3><a href="${esc(p.url)}">${esc(p.name)}</a></h3>
      <p class="pl-label ${label(p)[0]}">${esc(label(p)[1])}</p>
      <p class="pl-facts">${esc(facts(p))}</p>
      <p class="pl-text">${esc(p.text)}</p>
      <button class="btn btn-ink" type="button" data-copy="${esc(line(p)).replace(/\n/g, '&#10;')}" data-copied="${esc(c.copied)}">${esc(c.copy)}</button>
    </li>`;
  const body = `<section class="pg-hero"><div class="wrap">
    <span class="pots" data-pots data-greet data-look=".pg-h1 .h-b"></span>
    ${h1(c.h1)}
    <p class="pg-claim">${rich(c.claim)}</p>
  </div></section>
<div class="pg pg-wide">
  <section aria-label="Plugins">
    <ul class="pls">${list.map(item).join('')}
      <li class="pl pl-yours"><h3>${esc(c.yours.title)}</h3><p class="pl-text">${rich(c.yours.text)}</p><a href="#make">${esc(c.yours.more)}</a></li></ul>
    <p class="pl-warning"><b>${esc(c.warning.strong)}</b> ${rich(c.warning.text)}</p>
    <p class="pl-report">${c.warning.links.map((l) => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>
  </section>
  <section id="make"><h2 class="pg-h2">${esc(c.make.title)}</h2>
    <ol class="steps">${c.make.steps.map((s) => `<li><b>${rich(s.title)}</b><p>${inline(s.text)}</p></li>`).join('')}</ol></section>
</div>`;
  const md = `# ${c.h1.join(' ')}

${c.claim}

**${c.warning.strong}** ${c.warning.text}

${c.warning.links.map((l) => `[${l.label}](${l.url})`).join(' · ')}

${list.map((p) => `## [${p.name}](${p.url})

${label(p)[1]} · ${facts(p)}

${texts[p.repo] ?? (p.text ? `Its author says: ${plain(p.text)}` : '')}

The message for your bot:

> ${line(p).replace(/\n/g, '\n> ')}`).join('\n\n')}

## ${c.make.title}

${c.make.steps.map((s, i) => `${i + 1}. **${s.title}.** ${s.text}`).join('\n')}
`;
  return { html: page({ slug: c.slug, title: c.title, description: c.description, body }), md };
}

/* ── the docs: the Markdown of docs/ in the Pots repository, copied here as it is ── */
const webpSize = (path) => { const b = readFileSync(path); return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; }; // a lossy WebP
function docs(c) {
  const slugOf = new Map(c.pages.map((p) => [p.file, p.slug]));
  const text = (tokens) => tokens.map((t) => (t.tokens ? text(t.tokens) : t.text ?? '')).join('');
  const id = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-'); // GitHub's, so that the same link works on both
  const pages = c.pages.map((p) => {
    const src = read('docs', p.file);
    const url = (href, twin) => { // where a link in this file goes: a page or a picture here, else the file on GitHub
      if (/^(?:https?:|mailto:|#)/.test(href)) return href;
      const [path, hash] = href.split('#');
      const file = posix.join(posix.dirname(p.file), path);
      const here = slugOf.has(file) ? `/${slugOf.get(file)}${twin ? '.md' : ''}` : file.startsWith('media/') ? `/docs/${file}` : null;
      return (here ? (twin ? SITE : '') + here : `${REPO}/blob/main/${posix.join('docs', file)}`) + (hash ? `#${hash}` : '');
    };
    const inline = (r, tokens) => r.parser.parseInline(tokens);
    const md = new Marked({ tokenizer: { url() {} }, renderer: {
      link({ href, tokens }) {
        if (/^https:\/\/[^/]+\.example(?:\/|$)/.test(href)) return inline(this, tokens);
        return `<a href="${esc(url(href))}">${inline(this, tokens)}</a>`;
      },
      image({ href, text: alt }) {
        const [w, h] = webpSize(join(ROOT, 'docs', posix.join(posix.dirname(p.file), href)));
        return `<img src="${esc(url(href))}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy">`;
      },
      code({ text: code, lang }) { // with a language it is a command; without one, a message for the bot
        const what = lang ? ['command', c.copyCommand] : ['message', c.copyMessage];
        return `<div class="doc-paste doc-paste-${what[0]}"><pre><code>${esc(code)}</code></pre><button type="button" data-copy="${esc(code).replace(/\n/g, '&#10;')}">${esc(what[1])}</button></div>`;
      },
      table({ header, rows }) {
        const cells = (row) => row.map((cell) => inline(this, cell.tokens));
        if (rows.length === 1 && rows[0].every((cell) => cell.tokens.length === 1 && cell.tokens[0].type === 'image')) {
          return `<ol class="doc-shots">${rows[0].map((cell, i) => `<li><a href="${esc(url(cell.tokens[0].href))}" target="_blank"><span>${i + 1}. ${cells(header)[i]} ↗</span>${cells(rows[0])[i]}</a></li>`).join('')}</ol>`;
        }
        if (header[0].text === '#') {
          return `<nav class="doc-walks" aria-label="Workflows">${rows.map(([n, name, when, runs]) => `<a href="${esc(url(name.tokens[0].href))}"><span class="doc-walk-n">${esc(n.text.padStart(2, '0'))}</span><span><b>${esc(text(name.tokens))}</b><span>${inline(this, when.tokens)}</span><small>${inline(this, runs.tokens)}</small></span><span aria-hidden="true">→</span></a>`).join('')}</nav>`;
        }
        return `<table><thead><tr>${cells(header).map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row).map((d) => `<td>${d}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      },
      blockquote({ tokens }) { // a chat when each paragraph starts with a name, such as **Bob:**
        const says = tokens.filter((t) => t.type !== 'space');
        const who = says.map((t) => (t.type === 'paragraph' && t.tokens[0].type === 'strong' ? /^(.+):$/.exec(t.tokens[0].text)?.[1] : null));
        if (says.length < 2 || !who.every(Boolean)) return `<blockquote>${this.parser.parse(tokens)}</blockquote>`;
        return `<div class="doc-chat">${says.map((t, i) => `<p${who[i] === 'You' ? ' class="mine"' : ''}>${inline(this, t.tokens)}</p>`).join('')}</div>`;
      },
    } });
    const [head, ...blocks] = md.lexer(src).filter((t) => t.type !== 'space');
    if (head?.depth !== 1 || blocks[0]?.type !== 'paragraph') throw new Error(`docs/${p.file}: it must start with its title and a paragraph`);
    const lead = blocks.shift();
    const parts = [];
    let intro = [];
    for (const t of blocks) {
      if (t.type === 'heading' && t.depth === 2) parts.push({ id: id(text(t.tokens)), title: md.parser([{ ...t, type: 'text' }]), blocks: [] });
      else (parts.at(-1)?.blocks ?? intro).push(t);
    }
    const title = text(head.tokens).replace(/^\d+\. /, '');
    return { ...p, md, src, url, title, name: title.split(': ')[0], lead, intro, parts };
  });
  for (const f of c.folded) if (!pages.some((p) => p.parts.some((s) => s.id === f))) throw new Error('content/docs.json: no section ' + f);
  return pages.map((p, i) => {
    const html = (blocks) => p.md.parser(blocks);
    const last = p.tab ? [[pages[i + 1], p.next]]
      : [[pages.find((x) => x.file === 'handbook/README.md'), c.back], ...(pages[i + 1] ? [[pages[i + 1], c.next.replace('{title}', pages[i + 1].title)]] : [])];
    const body = `<article class="doc">
  <header class="doc-top">
    <span class="pots" data-pots data-greet></span>
    <nav class="crumbs" aria-label="Docs">${pages.filter((x) => x.tab).map((x) => `<a href="/${x.slug}"${x === p ? ' aria-current="page"' : ''}>${esc(x.tab)}</a>`).join('')}${p.note ? `<span>${esc(p.note)}</span>` : ''}</nav>
    <h1>${esc(p.name)}</h1>
    ${html([p.lead]).replace('<p>', '<p class="doc-lead">')}  </header>
${p.intro.length ? `  <div class="doc-intro">${html(p.intro)}</div>\n` : ''}${p.parts.map((s) => (c.folded.includes(s.id)
    ? `  <details class="doc-fold" id="${s.id}"><summary><h2>${s.title}</h2></summary>${html(s.blocks)}</details>`
    : `  <section class="doc-part" id="${s.id}"><h2 class="pg-h2">${s.title}</h2>${html(s.blocks)}</section>`)).join('\n')}
  <nav class="doc-last" aria-label="More docs">${last.map(([to, words]) => `<a href="/${to.slug}">${esc(words)}</a>`).join('')}</nav>
</article>`;
    const anchors = new Set(p.parts.map((s) => s.id));
    for (const [, hash] of body.matchAll(/href="#([^"]+)"/g)) if (!anchors.has(hash)) throw new Error(`docs/${p.file}: no section #${hash}`);
    const description = text(p.lead.tokens);
    const trail = [['Pots', '/'], ...(p.tab ? [] : [[pages.find((x) => x.file === 'handbook/README.md').name, '/docs/handbook']]), [p.name, `/${p.slug}`]];
    return { slug: p.slug, html: page({ slug: p.slug, title: /Pots/.test(p.title) ? p.title : `${p.title} · Pots`, description, body, jsonld: [breadcrumb(trail)] }),
      md: p.src.replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${p.url(href, true)})`) };
  });
}

/* ── build ── */
rmSync(join(ROOT, 'dist'), { recursive: true, force: true });
cpSync(join(ROOT, 'static'), join(ROOT, 'dist'), { recursive: true });

// home, in English and in Chinese: absolute social image, canonical, the other language; noindex only in a local build
const front = (html, path) => html.replace(/<meta name="robots" content="noindex">\n?/, RELEASE ? '' : '<meta name="robots" content="noindex">\n')
  .replace('<meta property="og:image" content="/assets/social-preview-v2.png">', `<meta property="og:image" content="${SITE}/assets/social-preview-v2.png">
<meta property="og:url" content="${SITE}${path}">
<link rel="canonical" href="${SITE}${path}">
<link rel="alternate" hreflang="en" href="${SITE}/">
<link rel="alternate" hreflang="zh-CN" href="${SITE}/zh">
<link rel="alternate" hreflang="x-default" href="${SITE}/">`);
out('index.html', front(home, '/').replace('<link rel="alternate" hreflang="en"', `<link rel="alternate" type="text/markdown" href="${SITE}/index.md">\n$&`));
out('zh.html', front(read('static', 'zh.html'), '/zh'));

const paths = ['/', '/zh'];
const MAKE = { compare, hub, agents, card, plugins, docs };
for (const c of CONTENT) {
  if (!MAKE[c.type]) throw new Error(c.slug + ': unknown type ' + c.type);
  for (const r of [MAKE[c.type](c)].flat()) {
    const slug = r.slug ?? c.slug;
    out(`${slug}.html`, r.html); // Pages serves /slug from slug.html with no redirect
    out(`${slug}.md`, r.raw ? r.md : `${r.md.trimEnd()}\n\n${NOCOIN_MD}\n`);
    paths.push('/' + slug);
  }
}
cpSync(join(ROOT, 'docs', 'media'), join(ROOT, 'dist', 'docs', 'media'), { recursive: true });
// The weekly card's kit, which a bot downloads (see /card.md): pots.sh/card-kit.tar.gz, one folder named kit.
// A card in Chinese also fetches pots.sh/card-kit-zh.tar.gz (the Chinese font, 2 MB), which unpacks into the same kit/assets.
const withBase = (p, data) => (p === 'SKILL.md' || p === 'render.mjs' ? Buffer.from(data.toString('utf8').replaceAll('{{BASE}}', CARD_BASE)) : data);
writeFileSync(join(ROOT, 'dist', 'card-kit.tar.gz'), tarGz(join(ROOT, 'card-kit'), 'kit', withBase));
writeFileSync(join(ROOT, 'dist', 'card-kit-zh.tar.gz'), tarGz(join(ROOT, 'card-kit-zh'), 'kit', withBase));
out('llms.txt', read('content', 'llms.txt'));
out('index.md', read('content', 'home.md'));
out('robots.txt', RELEASE ? `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
out('_headers', '/*.md\n  Content-Type: text/markdown; charset=utf-8\n/llms.txt\n  Content-Type: text/plain; charset=utf-8\n/card-kit.tar.gz\n  Content-Type: application/gzip\n  Cache-Control: public, max-age=600\n/card-kit-zh.tar.gz\n  Content-Type: application/gzip\n  Cache-Control: public, max-age=600\n/card.md\n  Cache-Control: public, max-age=600\n');
out('404.html', page({ slug: '404', title: 'Page not found · Pots', description: 'This page does not exist.',
  body: `<section class="pg-hero"><div class="wrap"><span class="pots" data-pots data-eyes="x"></span>${h1(['Nothing here.', 'Pots looked.'])}<p class="pg-claim">This page does not exist.</p><div class="cta-row"><a class="btn btn-ink" href="/">Go home</a></div></div></section>` })
  .replace(/<link rel="(canonical|alternate)"[^>]*>\n/g, ''));
console.log(`built ${paths.length} pages${RELEASE ? ' (release)' : ' (local, noindex)'}: ${paths.join(' ')}`);
