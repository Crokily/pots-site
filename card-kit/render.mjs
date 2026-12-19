#!/usr/bin/env node
// Pots weekly card: card.json -> card-1.png … card-4.png (1800 × 2250), next to card.json.
//   node render.mjs <card.json> [--private <private-words.json>] [--debug]
// Needs Node 24+ and a Chrome, Chromium, Edge or Brave on this computer (CHROME=<path> to choose one).
// No network, no account, no packages. Checks that the text fits and that no private name is on the card.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--private');
if (!file) { console.error('Usage: node render.mjs <card.json> [--private private-words.json]'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const out = path.dirname(path.resolve(file));
const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };

// ── the shape of card.json ──
const str = (x) => typeof x === 'string' && x.trim().length > 0;
const problems = [];
const need = (ok, what) => { if (!ok) problems.push(what); };
need(str(data.owner) && str(data.dates), 'owner and dates');
need(['subscription', 'api', 'mixed', 'none'].includes(data.cost?.mode), 'cost.mode: subscription, api, mixed or none');
need(data.cost?.mode === 'none' || Number.isFinite(data.cost?.usd), 'cost.usd (a number) unless cost.mode is none');
need(str(data.cover?.title) && data.cover?.hero && data.cover.hero.number != null && str(data.cover.hero.label), 'cover.title, cover.hero.number, cover.hero.label');
need(Array.isArray(data.cover?.rows) && data.cover.rows.length >= 2 && data.cover.rows.length <= 3, 'cover.rows: 2 or 3 rows');
need(str(data.cover?.scope), 'cover.scope, such as "5 bots · 1 computer"');
need(str(data.receipt?.title) && Array.isArray(data.receipt?.groups) && data.receipt.groups.length >= 1 && data.receipt.groups.every((g) => str(g.label) && Array.isArray(g.rows) && g.rows.length), 'receipt.title and receipt.groups (each: label, figure, rows)');
need((data.receipt?.groups || []).filter((g) => g.feature).length <= 1, 'at most one receipt group with a feature');
need(data.night == null || (str(data.night.title) && data.night.timelines?.length === 2 && data.night.timelines.every((t) => str(t[0]) && t[1]?.length >= 2 && t[1].length <= 5) && str(data.night.band?.title) && data.night.band?.lines?.length >= 1),
  'night: null, or title, two timelines of 2 to 5 events each, band.title and band.lines');
need(str(data.people?.title) && str(data.people?.hands?.title) && Array.isArray(data.people?.crew) && data.people.crew.every((c) => str(c.name) && str(c.stat)), 'people.title, people.hands.title, people.crew (each: figure, role, name, stat)');
if (problems.length) fail('card.json needs: ' + problems.join('; ') + '. See example-card.json.');

// ── privacy: no other people's names, places, threads, emails, links or long numbers ──
const allow = new Set((data.allow || []).map((w) => `${w}`.toLowerCase()));
const strings = [];
JSON.stringify(data, (k, v) => { if (typeof v === 'string' && !['avatar', 'figure', 'mode'].includes(k)) strings.push(v); return v; });
const text = strings.join('\n');
const privFile = args.includes('--private') ? args[args.indexOf('--private') + 1] : path.join(out, 'private-words.json');
const found = new Set();
if (fs.existsSync(privFile)) {
  const words = JSON.parse(fs.readFileSync(privFile, 'utf8')).words || [];
  const lower = text.toLowerCase();
  for (const w of words) {
    const l = w.toLowerCase();
    if (allow.has(l)) continue;
    const ascii = /^[\x20-\x7e]+$/.test(l);
    const hit = ascii ? new RegExp(`(^|[^a-z0-9])${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(lower) : lower.includes(l);
    if (hit) found.add(w);
  }
} else console.warn(`! no ${privFile}: names were not checked. Run gather.mjs into this folder first.`);
// Emails, links, long numbers (accounts, phones) and money amounts. The cost on the card comes from cost.usd, not from text.
for (const m of text.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/\S+|www\.\S+|\b\d{7,}\b|(?:[A-Z]{1,3})?[$€£¥]\s?\d[\d,.]*[kKmM]?|\b\d[\d,.]*\s?(?:AUD|USD|EUR|GBP|RMB|CNY|JPY|dollars|bucks)\b/g)) if (!allow.has(m[0].toLowerCase())) found.add(m[0]);
if (found.size) fail(`private on the card: ${[...found].map((w) => `"${w}"`).join(', ')}. Take them out (say "a client", "my team", "a friend"; no amounts of money), or, only if the person agreed, list them in card.json "allow".`);

// ── letters: every character must be one the kit's fonts draw (assets/coverage.json, from tools/coverage.py) ──
// Latin (most European languages), Vietnamese and Cyrillic come with the kit; Simplified Chinese needs the Chinese font
// (card-kit-zh.tar.gz, SKILL.md step 1). Other scripts are not covered yet: the card is then made in English.
{
  const cov = JSON.parse(fs.readFileSync(new URL('assets/coverage.json', import.meta.url), 'utf8'));
  const inR = (rs, c) => { let lo = 0, hi = rs.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (c < rs[m][0]) hi = m - 1; else if (c > rs[m][1]) lo = m + 1; else return true; } return false; };
  const labelText = []; JSON.stringify(data.labels || {}, (k, v) => { if (typeof v === 'string') labelText.push(v); return v; });
  const shown = strings.concat(labelText).join('\n');
  const isHan = (ch) => /[\u2E80-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/u.test(ch);
  const noFont = new Set(), notInZh = new Set(), sysDrawn = new Set(), emoji = new Set(); let needZh = false;
  for (const ch of new Set(shown)) {
    const c = ch.codePointAt(0);
    if (/\s/u.test(ch) || c < 0x20 || inR(cov.base, c)) continue;
    if (/\p{Extended_Pictographic}/u.test(ch) && c > 0xff) { emoji.add(ch); continue; }
    if (isHan(ch)) { needZh = true; if (!inR(cov.zh, c)) notInZh.add(ch); continue; }
    if (/[\p{L}\p{M}\p{N}]/u.test(ch)) noFont.add(ch); else sysDrawn.add(ch);
  }
  if (emoji.size) fail(`emoji on the card: ${[...emoji].join(' ')}. The card uses words only: take them out.`);
  if (noFont.size) fail(`the kit's fonts have no letters for: ${[...noFont].slice(0, 30).join('')}. The card covers Latin, Vietnamese and Cyrillic letters and Simplified Chinese. For another script, make the card in English ("lang": "en") and tell the person, in their language, that the card does not have their script yet.`);
  const lang = String(data.lang || 'en').toLowerCase(), other = 'Japanese, Korean and Traditional Chinese are not covered yet: make the card in English ("lang": "en") and tell the person, in their language, that the card does not have their script yet.';
  if (/^(ja|ko)\b|^zh[-_](hant|tw|hk|mo)/.test(lang) || /[\u3040-\u30FF\u31F0-\u31FF\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/u.test(shown)) fail(other);
  if (notInZh.size) fail(`not in the card's Chinese font (the 6,763 common Simplified Chinese characters, GB2312): ${[...notInZh].join('')}. In a Simplified Chinese card, use another word. ${other}`);
  if (needZh && !fs.existsSync(new URL('assets/NotoSansSC-GB2312.woff2', import.meta.url)))
    fail(`the card has Chinese text, and the Chinese font is not in the kit yet. In the folder that holds kit/, run: curl -fsSL {{BASE}}-kit-zh.tar.gz | tar -xz   (Windows: curl.exe -fsSL -o kit-zh.tar.gz {{BASE}}-kit-zh.tar.gz; tar -xzf kit-zh.tar.gz). Then render again.`);
  if (sysDrawn.size) console.warn(`! drawn with a system font, not the card's: ${[...sysDrawn].join(' ')}. Check that they look right on the images.`);
}

// ── a browser ──
function findBrowser() {
  if (process.env.CHROME) return process.env.CHROME;
  const home = os.homedir();
  const which = (n) => { try { return execFileSync(process.platform === 'win32' ? 'where' : 'which', [n], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split(/\r?\n/)[0].trim() || null; } catch { return null; } };
  const globDir = (dir, test) => { try { return fs.readdirSync(dir).map((d) => path.join(dir, d)).filter(test); } catch { return []; } };
  const cands = [];
  if (process.platform === 'darwin') {
    for (const base of ['/Applications', path.join(home, 'Applications')])
      cands.push(`${base}/Google Chrome.app/Contents/MacOS/Google Chrome`, `${base}/Chromium.app/Contents/MacOS/Chromium`, `${base}/Microsoft Edge.app/Contents/MacOS/Microsoft Edge`,
        `${base}/Brave Browser.app/Contents/MacOS/Brave Browser`, `${base}/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary`);
  } else if (process.platform === 'win32') {
    for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean))
      cands.push(path.join(base, 'Google/Chrome/Application/chrome.exe'), path.join(base, 'Microsoft/Edge/Application/msedge.exe'),
        path.join(base, 'Chromium/Application/chrome.exe'), path.join(base, 'BraveSoftware/Brave-Browser/Application/brave.exe'));
  } else {
    for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser']) { const p = which(n); if (p) cands.push(p); }
    cands.push('/snap/bin/chromium', '/usr/bin/chromium');
  }
  // Browsers that Playwright or Puppeteer downloaded, and one this kit installed (see SKILL.md).
  const caches = [path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'browser'), path.join(home, '.cache', 'pots-card'),
    path.join(home, '.cache', 'puppeteer'), path.join(home, '.cache', 'ms-playwright'), path.join(home, 'Library', 'Caches', 'ms-playwright'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright')].filter(Boolean);
  const exe = /^(chrome|chrome-headless-shell|headless_shell|chromium|msedge|Google Chrome for Testing|Chromium)(\.exe)?$/;
  const walk = (dir, depth) => { if (depth > 6) return; for (const p of globDir(dir, () => true)) { try { const st = fs.statSync(p); if (st.isDirectory()) walk(p, depth + 1); else if (exe.test(path.basename(p)) && (process.platform === 'win32' || st.mode & 0o111)) cands.push(p); } catch {} } };
  for (const c of caches) walk(c, 0);
  return cands.find((p) => { try { return fs.statSync(p).isFile(); } catch { return false; } }) || null;
}
const chromePath = findBrowser();
if (!chromePath) fail('No Chrome, Chromium, Edge or Brave found. Install one as SKILL.md says (step "No browser?"), or set CHROME=<path to the browser>.');

// ── render ──
let avatar = null;
if (data.avatar) {
  const a = path.resolve(out, data.avatar);
  if (fs.existsSync(a)) avatar = `data:image/${/\.png$/i.test(a) ? 'png' : /\.webp$/i.test(a) ? 'webp' : 'jpeg'};base64,${fs.readFileSync(a).toString('base64')}`;
  else console.warn(`! avatar ${a} not found: the card shows an initial instead.`);
}
const kit = new URL('.', import.meta.url);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pots-card-'));
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', '--disable-background-networking', '--disable-default-apps', '--disable-extensions',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', '--allow-file-access-from-files',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, ...(process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
let ws, code = 0;
try {
  let port;
  for (let i = 0; i < 200 && !port; i++) { try { port = Number(fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await wait(100); } }
  if (!port) throw Error(`The browser at ${chromePath} did not start. Set CHROME to another one.`);
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const pending = new Map(); let id = 0;
  ws.onmessage = (e) => { const m = JSON.parse(e.data); const p = pending.get(m.id); if (!p) return; pending.delete(m.id); clearTimeout(p.timer); m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result); };
  const cmd = (method, params = {}) => new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('Timed out: ' + method)), 30000); pending.set(++id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params })); });
  const evalPage = async (expression) => {
    const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0].replace(/^Error: /, ''));
    return r.result.value;
  };
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 1500, deviceScaleFactor: 1.5, mobile: false });
  await cmd('Page.navigate', { url: new URL('deck.html', kit).href });
  for (let i = 0; i < 200; i++) { if (await evalPage('document.readyState==="complete" && typeof paint==="function"')) break; await wait(50); }
  const mask = fs.readFileSync(new URL('assets/ink.png', kit)).toString('base64');
  const info = await evalPage(`paint(${JSON.stringify(data)},'data:image/png;base64,${mask}',${JSON.stringify(avatar)})`);
  const n = info.length;
  const shots = [];
  for (let page = 1; page <= n; page++) {
    await evalPage(`show(${page})`);
    const { data: png } = await cmd('Page.captureScreenshot', { format: 'png' });
    shots.push([path.join(out, `card-${page}.png`), Buffer.from(png, 'base64')]);
  }
  // A preview of how X shows four images in a post: the middle 16:9 of each. For checking only; do not send it.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 2412, height: 1362, deviceScaleFactor: 0.5, mobile: false });
  await evalPage(`show('grid')`);
  const { data: grid } = await cmd('Page.captureScreenshot', { format: 'png' });
  shots.push([path.join(out, 'x-preview.png'), Buffer.from(grid, 'base64')]);
  for (const f of fs.readdirSync(out)) if (/^card-\d\.png$/.test(f)) fs.rmSync(path.join(out, f));
  for (const [dest, buf] of shots) fs.writeFileSync(dest, buf);
  if (args.includes('--debug')) for (const [k, t] of info) console.log(`--- ${k}\n${t}`);
  console.log(`✓ ${n} images: ${shots.slice(0, n).map(([p]) => p).join(', ')}\n  (x-preview.png shows how X crops them in one post; it is for you, not to send)`);
} catch (e) {
  console.error('✗ ' + e.message); code = 1;
} finally {
  try { ws?.close(); } catch {}
  chrome.kill('SIGTERM'); await wait(300);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(code);
