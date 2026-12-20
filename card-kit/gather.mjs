#!/usr/bin/env node
// Pots weekly card: read the bots' own records for a week. Read-only; sends nothing; no packages (Node 24+).
//
//   node gather.mjs [--days 7 | --from YYYY-MM-DD [--to YYYY-MM-DD]] [--bots id,id] [--me "Name or address"]...
//                   [--home ~/.pots] [--tz Area/City] [--out ./week]
//
// Writes into --out:
//   stats.json          numbers only (no message text), with what each one counts
//   journal/<bot>.md    PRIVATE: each bot's week as a timeline, to pick the highlights from. Never post it.
//   private-words.json  names of people, places and threads; render.mjs refuses a card that shows one
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// ── arguments ──
const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : dflt; };
const many = (name) => argv.flatMap((a, i) => (a === '--' + name ? [argv[i + 1]] : []));
if (argv.includes('--help') || argv.includes('-h')) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n')); process.exit(0); }
const HOME = path.resolve(opt('home', process.env.POTS_HOME || path.join(os.homedir(), '.pots')));
const PI_DIR = process.env.PI_CODING_AGENT_DIR || path.join(os.homedir(), '.pi', 'agent');
const TZ = opt('tz', Intl.DateTimeFormat().resolvedOptions().timeZone);
const OUT = path.resolve(opt('out', 'week'));
const OFFLINE_GAP = 6 * 3600e3;   // 6 hours or more between my messages = offline
const FANOUT_SPAN = 3600e3;       // sub-agents of one parent started within an hour = one job
const warnings = [];

// Local dates in TZ: the UTC instant of local midnight.
function zoned(y, m, d) {
  let t = Date.UTC(y, m - 1, d);
  for (let i = 0; i < 3; i++) {
    const p = parts(t); const local = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
    t -= local - Date.UTC(y, m - 1, d);
  }
  return t;
}
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'short' });
function parts(t) {
  const o = Object.fromEntries(fmt.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, min: +o.minute, wd: o.weekday };
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (t) => { const p = parts(t); return `${p.wd} ${MON[p.m - 1]} ${p.d}`; };
const hm = (t) => { const p = parts(t); return `${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`; };
const clock = (t) => { const p = parts(t); const h = p.h % 12 || 12; return `${p.wd} ${h}:${String(p.min).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`; };
const iso = (t) => { const p = parts(t); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')} ${hm(t)}`; };

const now = Date.now();
let lo, hi;
if (opt('from')) {
  const [y, m, d] = opt('from').split('-').map(Number); lo = zoned(y, m, d);
  if (opt('to')) { const [y2, m2, d2] = opt('to').split('-').map(Number); hi = Math.min(zoned(y2, m2, d2), now); } else hi = now;
} else {
  // The last N calendar days, today included: from local midnight N-1 days ago until now.
  hi = now; const p = parts(now - (Number(opt('days', 7)) - 1) * 86400e3); lo = zoned(p.y, p.m, p.d);
}
if (!(lo < hi)) throw Error('The week must start before it ends, and not in the future.');
const first = parts(lo), last = parts(hi - 1);
const label = first.m === last.m ? `${MON[first.m - 1]} ${first.d}–${last.d}` : `${MON[first.m - 1]} ${first.d} – ${MON[last.m - 1]} ${last.d}`;

// ── bots ──
const BOTS_DIR = path.join(HOME, 'bots');
if (!fs.existsSync(BOTS_DIR)) throw Error(`No Pots bots folder at ${BOTS_DIR}. Pass --home <the Pots home, as \`pots status\` prints>.`);
const wanted = (opt('bots') || '').split(',').map((s) => s.trim()).filter(Boolean);
const botIds = fs.readdirSync(BOTS_DIR).filter((id) => fs.existsSync(path.join(BOTS_DIR, id, 'bot.sqlite')) && (!wanted.length || wanted.includes(id))).sort();
for (const w of wanted) if (!botIds.includes(w)) warnings.push(`bot ${w}: no ${path.join(BOTS_DIR, w, 'bot.sqlite')}`);
if (!botIds.length) throw Error('No bots found.');

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const firstText = (f, n) => { try { return fs.readFileSync(f, 'utf8').replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, n); } catch { return ''; } };

// Which providers run on a subscription, an API key, or a local model: pi's auth.json (types only, never keys) and models.json.
const auth = readJson(path.join(PI_DIR, 'auth.json')) || {};
const modelsJson = readJson(path.join(PI_DIR, 'models.json')) || {};
const SUBSCRIPTION = new Set(['openai-codex', 'github-copilot', 'google-gemini-cli', 'google-antigravity', 'agy', 'claude-code']);
function providerKind(p) {
  const a = auth[p];
  if (a?.type === 'oauth') return 'subscription';
  if (a?.type === 'api_key' || a?.type === 'api-key' || a?.key) return 'api';
  if (SUBSCRIPTION.has(p)) return 'subscription';
  const custom = modelsJson.providers?.[p];
  if (custom?.baseUrl) return /\/\/(localhost|127\.|0\.0\.0\.0|\[?::1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|[^/]*\.local\b)/.test(custom.baseUrl) ? 'local' : 'api';
  if (/^(ollama|lmstudio|llama|local)/.test(p)) return 'local';
  return 'api'; // a key from the environment
}
// List prices per million tokens, only for logs that carry no price (a provider that records zero).
const PRICES = readJson(new URL('prices.json', import.meta.url)) || {};
function family(provider, model) {
  const m = `${model}`.toLowerCase();
  if (/claude|opus|sonnet|haiku|fable/.test(m)) return 'Claude';
  if (/gemini|gemma/.test(m)) return 'Gemini';
  if (/gpt|^o\d|codex/.test(m)) return provider === 'openai-codex' ? 'ChatGPT' : 'GPT';
  for (const [re, name] of [[/grok/, 'Grok'], [/deepseek/, 'DeepSeek'], [/qwen/, 'Qwen'], [/glm/, 'GLM'], [/kimi/, 'Kimi'], [/llama/, 'Llama'], [/mistral|codestral/, 'Mistral'], [/minimax/, 'MiniMax']]) if (re.test(m)) return name;
  return model;
}
const TOOL_KIND = { bash: 'commands', screen: 'screen', read: 'files', write: 'files', edit: 'files', grep: 'files', find: 'files', ls: 'files',
  send: 'chat', react: 'chat', call: 'chat', task: 'sub_agents', codemode: 'code' };

// ── helpers ──
function union(iv) {
  const out = [];
  for (const [a, b] of [...iv].sort((x, y) => x[0] - y[0])) {
    if (out.length && a <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], b); else out.push([a, b]);
  }
  return out;
}
function all(db, sql, ...args) { try { return db.prepare(sql).all(...args); } catch (e) { return null; } }
function children(db) {
  // Replay the bot.children document: id -> {title, parent, model, routine, startedAt, endedAt}.
  const doc = all(db, "SELECT id FROM pi_documents WHERE kind='bot.children'")?.[0];
  if (!doc) return [];
  let state = {};
  for (const r of all(db, 'SELECT kind, content FROM pi_document_revisions WHERE document_id=? ORDER BY seq', doc.id) || []) {
    const ops = JSON.parse(r.content);
    if (r.kind === 'base') { state = ops; continue; }
    for (const op of ops) {
      let node = state; const p = op[1];
      for (const k of p.slice(0, -1)) { if (typeof node[k] !== 'object' || node[k] === null) node[k] = {}; node = node[k]; }
      const k = p.at(-1);
      if (op[0] === 's') node[k] = op[2];
      else if (op[0] === 'd') delete node[k];
      else if (op[0] === 'p') { if (!Array.isArray(node[k])) node[k] = []; node[k].splice(op[2], op[3], ...op[4]); }
    }
  }
  return Object.values(state.children || {}).filter((c) => c && typeof c === 'object' && c.startedAt);
}
const clip = (s, n) => { const t = `${s ?? ''}`.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ── me: the person whose card this is ──
const meTerms = many('me').map((s) => s.toLowerCase());
let meName = null;
const dbs = {};
for (const id of botIds) dbs[id] = new DatabaseSync(path.join(BOTS_DIR, id, 'bot.sqlite'), { readOnly: true, timeout: 10000 });
if (!meTerms.length) {
  const count = new Map();
  for (const id of botIds) for (const r of all(dbs[id], `SELECT lower(coalesce(p.real_name, p.name)) n, count(*) c FROM gw_messages m JOIN gw_people p ON p.address=m.person
      JOIN gw_places pl ON pl.address=m.place WHERE m.from_me=0 AND coalesce(p.bot,0)=0 AND pl.kind='dm' AND m.channel!='terminal' AND m.at>=? GROUP BY 1`, lo - 30 * 86400e3) || [])
    if (r.n) count.set(r.n, (count.get(r.n) || 0) + r.c);
  meName = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  if (meName) meTerms.push(meName);
  warnings.push(meName ? `me: guessed "${meName}" (the person who writes to the bots most in DMs, plus the terminal). Pass --me "<name>" to change.` : 'me: nobody found in DMs; only the terminal counts as me. Pass --me "<name>".');
}
const meAddresses = new Set();
const privateWords = new Set();
for (const id of botIds) {
  for (const p of all(dbs[id], 'SELECT address, channel, name, real_name, bot FROM gw_people') || []) {
    const names = [p.name, p.real_name].filter(Boolean).map((s) => s.toLowerCase());
    const terminalHuman = p.channel === 'terminal' && !p.address.endsWith('@bot');
    if (terminalHuman || meTerms.some((t) => t === p.address.toLowerCase() || names.includes(t))) meAddresses.add(p.address);
  }
}
// Words that are also everyday words or the user's own bots do not count as private.
const COMMON = new Set(('bot bots general random team dev development marketing design ops support sales news announcements social test testing help chat '
  + 'home main project projects work admin alerts updates daily weekly notes ideas feedback dm terminal clawbox slackbot').split(' '));
const ownBots = new Set(fs.readdirSync(BOTS_DIR).flatMap((id) => [id, readJson(path.join(BOTS_DIR, id, 'bot.json'))?.name].filter(Boolean).map((s) => s.toLowerCase())));
for (const id of botIds) {
  for (const p of all(dbs[id], 'SELECT address, name, real_name FROM gw_people') || [])
    // A person's full name, and each part of it (a first name alone is still their name).
    if (!meAddresses.has(p.address)) for (const n of [p.name, p.real_name]) if (n) { privateWords.add(n); for (const part of n.split(/[\s._-]+/)) if (/^\p{Lu}\p{L}{2,}$/u.test(part)) privateWords.add(part); }
  for (const p of all(dbs[id], "SELECT name FROM gw_places WHERE kind!='dm'") || []) if (p.name) privateWords.add(p.name);
  for (const p of all(dbs[id], 'SELECT name FROM gw_threads') || []) if (p.name) privateWords.add(p.name);
}

// ── per bot ──
const allGen = new Map();        // bot/conversation -> generation intervals
const toolStarts = [], genStarts = [], sentAll = [], kidsAll = [];
const myMsgs = new Map();         // message address -> time (one message seen by several bots counts once)
const costBy = new Map();         // provider -> {kind, requests, usd, models}
let unpriced = 0, unpricedModels = new Map();
const perBot = [];
const journals = {};

for (const id of botIds) {
  const db = dbs[id];
  const bot = readJson(path.join(BOTS_DIR, id, 'bot.json')) || {};
  const row = { id, name: bot.name || id, model: bot.model || null, channels: Array.isArray(bot.channels) ? bot.channels.map((c) => c.type || c.channel || '?') : Object.keys(bot.channels || {}) };
  const J = [];                   // [time, line]
  const add = (t, line) => J.push([t, line]);

  // Model turns and actions, in every conversation (the main agent and sub-agents).
  const tasks = all(db, `SELECT conversation_id c, kind, json_extract(record,'$.startedAt') s, json_extract(record,'$.endedAt') e,
      json_extract(record,'$.state.outcome.result.entryId') entry, json_extract(record,'$.input.call.name') nested FROM pi_tasks WHERE kind IN ('pi.generation','pi.tool')
      AND json_extract(record,'$.startedAt') < ? AND coalesce(json_extract(record,'$.endedAt'), ?) > ?`, hi, hi, lo);
  if (!tasks) warnings.push(`${id}: no agent journal (pi_tasks); actions and cost are 0`);
  const entryTool = db.prepare("SELECT json_extract(record,'$.model[0].toolName') n FROM pi_entries WHERE id=?");
  const entryGen = db.prepare(`SELECT json_extract(record,'$.model[0].provider') p, json_extract(record,'$.model[0].model') m,
      json_extract(record,'$.model[0].usage.cost.total') c, json_extract(record,'$.model[0].usage.input') i, json_extract(record,'$.model[0].usage.output') o,
      json_extract(record,'$.model[0].usage.cacheRead') cr, json_extract(record,'$.model[0].usage.cacheWrite') cw FROM pi_entries WHERE id=?`);
  let actions = 0, turns = 0; const kinds = {}; let usd = 0;
  for (const t of tasks || []) {
    if (t.e && t.e > t.s && t.kind === 'pi.generation') {
      const k = `${id}/${t.c}`; if (!allGen.has(k)) allGen.set(k, []);
      allGen.get(k).push([Math.max(t.s, lo), Math.min(t.e, hi)]);
    }
    if (t.s < lo || t.s >= hi) continue;
    if (t.kind === 'pi.tool') {
      actions++; toolStarts.push(t.s);
      // A nested call is one that code mode made (an MCP or API call): it has its name in the task.
      const n = t.nested || (t.entry ? entryTool.get(t.entry)?.n : null);
      const kind = TOOL_KIND[n] || (n?.startsWith('mcp') || t.nested ? 'code' : 'other');
      kinds[kind] = (kinds[kind] || 0) + 1;
    } else {
      turns++; genStarts.push(t.s);
      const g = t.entry ? entryGen.get(t.entry) : null;
      if (!g?.p) continue;
      let c = Number(g.c) || 0;
      const tokens = (g.i || 0) + (g.o || 0) + (g.cr || 0) + (g.cw || 0);
      const kind = providerKind(g.p);
      if (!c && tokens && kind !== 'local') {
        const price = PRICES[g.m] || PRICES[`${g.p}/${g.m}`];
        if (price) c = ((g.i || 0) * price.input + (g.o || 0) * price.output + (g.cr || 0) * (price.cacheRead ?? price.input) + (g.cw || 0) * (price.cacheWrite ?? price.input)) / 1e6;
        else { unpriced++; unpricedModels.set(`${g.p}/${g.m}`, (unpricedModels.get(`${g.p}/${g.m}`) || 0) + 1); }
      }
      usd += c;
      if (!costBy.has(g.p)) costBy.set(g.p, { provider: g.p, kind, requests: 0, usd: 0, models: {} });
      const b = costBy.get(g.p); b.requests++; b.usd += c; b.models[g.m] = (b.models[g.m] || 0) + 1;
    }
  }
  Object.assign(row, { actions, model_turns: turns, actions_by_kind: kinds, api_value_usd: Math.round(usd * 100) / 100 });

  // Sub-agents.
  const kids = children(db).filter((c) => c.startedAt >= lo && c.startedAt < hi);
  const timers = all(db, 'SELECT child, created_at, note FROM bot_timers WHERE child IS NOT NULL AND created_at>=? AND created_at<?', lo, hi + 3600e3) || [];
  const routineDays = new Map();
  for (const c of kids) {
    c.bot = id;
    const notes = timers.filter((t) => t.child === c.id && t.created_at >= c.startedAt - 1000 && t.created_at <= (c.endedAt || hi) + 60e3);
    c.raised = notes.length > 0;
    kidsAll.push(c);
    const mins = c.endedAt ? Math.round((c.endedAt - c.startedAt) / 60e3) : null;
    if (c.routine) {
      const k = `${day(c.startedAt)}|${c.routine}`;
      if (!routineDays.has(k)) routineDays.set(k, { t: c.startedAt, routine: c.routine, runs: 0, raised: [] });
      const r = routineDays.get(k); r.runs++; if (c.raised) r.raised.push(`${hm(c.startedAt)} "${clip(notes[0].note, 110)}"`);
    } else {
      add(c.startedAt, `⊕ sub-agent ${c.id}${c.parent ? ` (of ${c.parent})` : ''}: "${clip(c.title, 90)}"${c.model ? ` · ${c.model.split('/').pop()}` : ''}${mins != null ? ` · ${mins} min` : ' · still running'}`);
      for (const n of notes) add(n.created_at, `⚑ ${c.id} reported: "${clip(n.note, 140)}"`);
    }
  }
  for (const r of routineDays.values()) add(r.t, `⟳ routine "${r.routine}" ran ${r.runs}× on its own${r.raised.length ? `; it raised something ${r.raised.length}×: ${r.raised.slice(0, 4).join('; ')}` : ''}`);
  const noteRuns = (all(db, "SELECT routine, started_at FROM bot_routine_runs WHERE result='woke' AND started_at>=? AND started_at<?", lo, hi) || []);
  for (const r of noteRuns) add(r.started_at, `⟳ routine "${r.routine}" woke it`);
  Object.assign(row, { sub_agents: kids.length, routine_sub_agents: kids.filter((c) => c.routine).length,
    routine_raised: kids.filter((c) => c.routine && c.raised).length, routine_note_wakes: noteRuns.length });

  // Messages.
  const people = new Map((all(db, 'SELECT address, name, real_name, bot, channel FROM gw_people') || []).map((p) => [p.address, p]));
  const places = new Map((all(db, 'SELECT address, name, kind FROM gw_places') || []).map((p) => [p.address, p]));
  const where = (a) => { const p = places.get(a); return !p ? '?' : p.kind === 'dm' ? 'DM' : `#${p.name || p.kind}`; };
  const human = (addr, ch) => { const p = people.get(addr); return p ? (p.bot === 0 || (p.bot == null && ch === 'terminal' && !addr.endsWith('@bot'))) : false; };
  const sent = all(db, "SELECT o.sent_at t, o.text, o.to_address a FROM gw_outbox o WHERE o.state='sent' AND o.sent_at>=? AND o.sent_at<? ORDER BY o.sent_at", lo, hi) || [];
  sentAll.push(...sent.map((s) => s.t));
  // A run of messages to one place within 10 minutes is one line: its last message, which usually says what came of it.
  for (let i = 0; i < sent.length; i++) {
    let j = i; const place = (sent[i].a || '').split(/[/|]/)[0];
    while (j + 1 < sent.length && sent[j + 1].t - sent[j].t < 10 * 60e3 && (sent[j + 1].a || '').split(/[/|]/)[0] === place) j++;
    const p = [...places.keys()].find((k) => sent[i].a?.startsWith(k));
    add(sent[j].t, `→ ${p ? where(p) : 'sent'}: "${clip(sent[j].text, 150)}"${j > i ? ` (+${j - i} earlier)` : ''}`);
    i = j;
  }
  const mine = all(db, 'SELECT address, at, text, place, person FROM gw_messages WHERE from_me=0 AND at>=? AND at<? ORDER BY at', lo - 2 * 86400e3, hi + 86400e3) || [];
  const mineIn = [];
  // My messages: all of them tell when I was online; the journal keeps those that were for this bot (a DM, or one that woke it).
  const wokeBy = new Map((all(db, "SELECT message, wake FROM gw_events WHERE kind='message' AND from_me=0 AND at>=? AND at<?", lo, hi) || []).map((e) => [e.message, e.wake]));
  for (const m of mine) {
    if (!meAddresses.has(m.person)) continue;
    if (!myMsgs.has(m.address)) myMsgs.set(m.address, m.at);
    if (m.at >= lo && m.at < hi && (places.get(m.place)?.kind === 'dm' || ['dm', 'mention', 'relevant', 'heard', 'steer', 'interaction'].includes(wokeBy.get(m.address)))) mineIn.push(m);
  }
  for (let i = 0; i < mineIn.length; i++) {
    let j = i; let text = mineIn[i].text;
    while (j + 1 < mineIn.length && mineIn[j + 1].at - mineIn[j].at < 5 * 60e3 && mineIn[j + 1].place === mineIn[i].place) { j++; text += ' / ' + mineIn[j].text; }
    add(mineIn[i].at, `← me in ${where(mineIn[i].place)}: "${clip(text, 160)}"`);
    i = j;
  }
  const ev = all(db, `SELECT e.at, e.person, e.place, e.wake, e.channel, pl.kind pk FROM gw_events e LEFT JOIN gw_places pl ON pl.address=e.place
      WHERE e.kind='message' AND e.from_me=0 AND e.at>=? AND e.at<?`, lo, hi) || [];
  const woke = new Set(['dm', 'mention', 'relevant', 'heard', 'steer', 'interaction']);
  const others = new Map();
  let team = 0, mineWoke = 0, heard = 0, passed = 0;
  for (const e of ev) {
    const group = ['channel', 'group', 'forum'].includes(e.pk);
    if (group) heard++;
    if (e.wake === 'judge_no') passed++;
    if (!meAddresses.has(e.person) && human(e.person, e.channel)) {
      if (woke.has(e.wake)) team++;
      const k = `${day(e.at)}|${where(e.place)}`; others.set(k, { t: e.at, n: (others.get(k)?.n || 0) + 1, where: where(e.place) });
    } else if (meAddresses.has(e.person) && woke.has(e.wake)) mineWoke++;
  }
  for (const o of others.values()) add(o.t, `· ${o.n} messages from other people in ${o.where}`);
  const posted = all(db, `SELECT count(*) n FROM gw_messages m JOIN gw_places p ON p.address=m.place WHERE m.from_me=1 AND p.kind IN ('channel','group','forum') AND m.at>=? AND m.at<?`, lo, hi)?.[0]?.n || 0;
  Object.assign(row, { messages_sent: sent.length, my_messages_to_it: mineIn.length, other_people_messages_handled: team,
    group_messages_heard: heard, group_messages_posted: posted, messages_let_pass_by_judge: passed });

  // Pages, hands, sign-ins.
  const pages = all(db, 'SELECT page, min(created_at) t FROM bot_page_links WHERE created_at>=? AND created_at<? GROUP BY page', lo, hi) || [];
  for (const p of pages) add(p.t, `▣ page "${clip(p.page, 60)}" shared`);
  const desk = all(db, 'SELECT started_at s, ended_at e, text FROM bot_desktop_links WHERE started_at IS NOT NULL AND started_at>=? AND started_at<?', lo, hi) || [];
  for (const d of desk) add(d.s, `✋ I took over its screen${d.e ? ` for ${Math.max(1, Math.round((d.e - d.s) / 60e3))} min` : ''}: "${clip(d.text, 120)}"`);
  const secrets = all(db, 'SELECT used_at t, keys FROM bot_secret_links WHERE used_at IS NOT NULL AND used_at>=? AND used_at<?', lo, hi) || [];
  for (const s of secrets) add(s.t, `🔑 I gave it secrets on a password page: ${clip(s.keys, 120)}`);
  const logins = all(db, 'SELECT at t, provider FROM bot_logins WHERE at>=? AND at<?', lo, hi) || [];
  for (const l of logins) add(l.t, `🔐 I signed it in to ${l.provider}`);
  const screenMin = desk.reduce((a, d) => a + (d.e && d.e > d.s ? (d.e - d.s) / 60e3 : 0), 0);
  Object.assign(row, { pages: pages.length, hands: desk.length + secrets.length + logins.length, screen_takeovers: desk.length,
    screen_minutes: Math.round(screenMin * 10) / 10, secret_pages: secrets.length, sign_ins: logins.length });
  const wakes = all(db, 'SELECT reason, count(*) n FROM bot_wakes WHERE at>=? AND at<? GROUP BY reason', lo, hi) || [];
  row.wakes = Object.fromEntries(wakes.map((w) => [w.reason, w.n]));
  perBot.push(row);
  journals[id] = { row, bot, J, about: firstText(path.join(BOTS_DIR, id, 'responsibilities.md'), 500) || firstText(path.join(BOTS_DIR, id, 'AGENTS.md'), 500) };
}

// ── across the bots ──
const sum = (k) => perBot.reduce((a, r) => a + (r[k] || 0), 0);
const actions = toolStarts.length;
// Peak: conversations with a model turn running at the same moment.
const evs = [];
for (const iv of allGen.values()) for (const [a, b] of union(iv)) evs.push([a, 1], [b, -1]);
evs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
let cur = 0, peak = 0, peakAt = null;
for (const [t, d] of evs) { cur += d; if (cur > peak) { peak = cur; peakAt = t; } }
const byHour = new Map(), byDay = new Map();
for (const t of toolStarts) { const p = parts(t); const h = `${day(t)} ${p.h}:00`; byHour.set(h, (byHour.get(h) || 0) + 1); byDay.set(day(t), (byDay.get(day(t)) || 0) + 1); }
const top = (m) => [...m].sort((a, b) => b[1] - a[1])[0];
// Biggest fan-out: sub-agents that one sub-agent started within an hour.
let fan = null;
const byParent = new Map();
for (const c of kidsAll) if (c.parent) { const k = `${c.bot}/${c.parent}`; if (!byParent.has(k)) byParent.set(k, []); byParent.get(k).push(c); }
for (const [k, cs] of byParent) {
  cs.sort((a, b) => a.startedAt - b.startedAt);
  for (let i = 0, j = 0; i < cs.length; i++) {
    while (cs[i].startedAt - cs[j].startedAt > FANOUT_SPAN) j++;
    const g = cs.slice(j, i + 1);
    if (!fan || g.length > fan.n) fan = { n: g.length, key: k, start: g[0].startedAt, end: g.every((c) => c.endedAt) ? Math.max(...g.map((c) => c.endedAt)) : null, titles: [...new Set(g.map((c) => clip(c.title, 60)))].slice(0, 4) };
  }
}
if (fan) {
  const [b, parent] = fan.key.split('/');
  const pc = kidsAll.find((c) => c.bot === b && c.id === parent);
  journals[b].J.push([fan.start, `★ biggest fan-out this week: ${parent}${pc ? ` "${clip(pc.title, 80)}"` : ''} started ${fan.n} sub-agents within an hour, e.g. ${fan.titles.map((t) => `"${t}"`).join(', ')}`]);
}
// Offline: gaps of 6 hours or more between my messages.
const myTimes = [...myMsgs.values()].sort((a, b) => a - b);
const windows = [];
for (let i = 0; i + 1 < myTimes.length; i++) {
  const [x, y] = [myTimes[i], myTimes[i + 1]];
  if (y - x < OFFLINE_GAP || y <= lo || x >= hi) continue;
  const s = Math.max(x, lo), e = Math.min(y, hi);
  const inn = (t) => t >= s && t < e;
  windows.push({ from: iso(x), to: iso(y), hours: Math.round((e - s) / 360e3) / 10, actions: toolStarts.filter(inn).length, model_turns: genStarts.filter(inn).length,
    sub_agents: kidsAll.filter((c) => inn(c.startedAt)).length, messages_sent: sentAll.filter(inn).length, first_message_after: y < hi ? clock(y) : null });
}
if (myTimes.length && hi - myTimes.at(-1) >= OFFLINE_GAP) {
  const s = Math.max(myTimes.at(-1), lo), inn = (t) => t >= s && t < hi;
  windows.push({ from: iso(myTimes.at(-1)), to: 'now', hours: Math.round((hi - s) / 360e3) / 10, actions: toolStarts.filter(inn).length, model_turns: genStarts.filter(inn).length,
    sub_agents: kidsAll.filter((c) => inn(c.startedAt)).length, messages_sent: sentAll.filter(inn).length, first_message_after: null });
}
if (!myTimes.length) warnings.push('offline: none of my messages found, so no offline hours.');
const offline = { windows: windows.length, hours: Math.round(windows.reduce((a, w) => a + w.hours, 0)), actions: windows.reduce((a, w) => a + w.actions, 0),
  sub_agents: windows.reduce((a, w) => a + w.sub_agents, 0), messages_sent: windows.reduce((a, w) => a + w.messages_sent, 0), list: windows };
if (offline.hours >= 0.9 * (hi - lo) / 3600e3)
  warnings.push(`offline: ${offline.hours} of the week's ${Math.round((hi - lo) / 3600e3)} hours count as offline, from ${myTimes.filter((t) => t >= lo && t < hi).length} messages of mine. If they wrote to the bots this week under another name or on another chat app, add it: --me can be given more than once.`);
// Mark journal lines that happened while I was offline.
const offIv = []; for (let i = 0; i + 1 < myTimes.length; i++) if (myTimes[i + 1] - myTimes[i] >= OFFLINE_GAP) offIv.push([myTimes[i], myTimes[i + 1]]);
if (myTimes.length) offIv.push([myTimes.at(-1), Infinity]);
const isOff = (t) => offIv.some(([a, b]) => t > a && t < b);

// Cost.
const providers = [...costBy.values()].map((b) => ({ ...b, usd: Math.round(b.usd * 100) / 100 })).sort((a, b) => b.usd - a.usd);
const byKind = (k) => Math.round(providers.filter((p) => p.kind === k).reduce((a, p) => a + p.usd, 0) * 100) / 100;
const fams = new Map();
for (const p of providers) for (const [m, n] of Object.entries(p.models)) { const f = family(p.provider, m); fams.set(f, (fams.get(f) || 0) + n); }
const total = Math.round(providers.reduce((a, p) => a + p.usd, 0) * 100) / 100;
const subs = byKind('subscription'), api = byKind('api');
const cost = { api_value_usd: total, on_subscriptions_usd: subs, on_api_keys_usd: api, local_requests: providers.filter((p) => p.kind === 'local').reduce((a, p) => a + p.requests, 0),
  unpriced_requests: unpriced, unpriced_models: Object.fromEntries(unpricedModels), requests: providers.reduce((a, p) => a + p.requests, 0),
  suggested_mode: total < 1 ? 'none' : api <= total * 0.05 ? 'subscription' : subs <= total * 0.05 ? 'api' : 'mixed',
  model_families: [...fams].sort((a, b) => b[1] - a[1]).map(([f]) => f), providers };
if (unpriced) warnings.push(`cost: ${unpriced} model requests had no price (${[...unpricedModels.keys()].join(', ')}); the dollar figure leaves them out.`);

const kindsAll = {};
for (const r of perBot) for (const [k, n] of Object.entries(r.actions_by_kind)) kindsAll[k] = (kindsAll[k] || 0) + n;
const hands = { total: sum('hands'), screen_takeovers: sum('screen_takeovers'), screen_minutes: Math.round(sum('screen_minutes') * 10) / 10, secret_pages: sum('secret_pages'), sign_ins: sum('sign_ins') };
const stats = {
  window: { label, from: iso(lo), to: iso(hi), days: Math.round((hi - lo) / 864e5 * 10) / 10, timezone: TZ },
  scope: { bots: botIds.length, bot_ids: botIds, computer: 1 },
  me: { name: meName || meTerms[0] || null, addresses: meAddresses.size, messages_this_week: myTimes.filter((t) => t >= lo && t < hi).length },
  totals: {
    actions, seconds_per_action: actions ? Math.round((hi - lo) / 1000 / actions * 10) / 10 : null, actions_by_kind: kindsAll,
    model_turns: genStarts.length, sub_agents: kidsAll.length, sub_agents_started_by_routines: kidsAll.filter((c) => c.routine).length,
    peak_working_at_once: peak ? { agents: peak, at: clock(peakAt) } : null,
    busiest_hour: top(byHour) ? { hour: top(byHour)[0], actions: top(byHour)[1] } : null,
    busiest_day: top(byDay) ? { day: top(byDay)[0], actions: top(byDay)[1] } : null,
    biggest_fanout: fan ? { sub_agents: fan.n, bot: fan.key.split('/')[0], started: clock(fan.start), minutes_first_start_to_last_end: fan.end ? Math.round((fan.end - fan.start) / 60e3) : null } : null,
    messages_sent: sum('messages_sent'), my_messages: stats_my(), other_people_messages_handled: sum('other_people_messages_handled'),
    group_messages_heard: sum('group_messages_heard'), group_messages_posted: sum('group_messages_posted'), messages_let_pass_by_judge: sum('messages_let_pass_by_judge'),
    pages: sum('pages'), proactive: { routine_sub_agents: sum('routine_sub_agents'), raised_something: sum('routine_raised'), routine_note_wakes: sum('routine_note_wakes') },
    hands, offline, cost,
  },
  bots: perBot,
  what_each_counts: {
    actions: 'tool calls the bots made, in every conversation, sub-agents included: shell commands, file reads and edits, screen steps, code and API calls, chat sends. Not human hours.',
    model_turns: 'model requests the bots made (each answer or step of thinking-then-acting).',
    sub_agents: 'sub-agents (children) started in the week, by the bots and by their routines.',
    peak_working_at_once: 'the most conversations with a model answer running at the same moment, across all the bots.',
    biggest_fanout: 'the most sub-agents one sub-agent started within an hour (one job split up).',
    hands: 'times a person had to step in: a screen takeover that was opened, a password page that was used, a sign-in done. Approvals in chat are not counted.',
    offline: 'gaps of 6 hours or more between my own messages to the bots, and what the bots did in them.',
    proactive: 'sub-agents that routines started on their own (nobody asked); raised_something = it then woke the bot with a note.',
    other_people_messages_handled: 'messages from other people (not me, not bots) that woke or steered a bot.',
    group_messages_heard: 'messages by others in group places; posted = the bots\' own messages there.',
    cost: 'the API list price of the model requests (what they would cost on pay-per-token API keys), not a bill. on_subscriptions_usd ran on subscription logins; on_api_keys_usd was paid per token. The judge (deciding model) is not included.',
  },
  warnings,
};
function stats_my() { return myTimes.filter((t) => t >= lo && t < hi).length; }

fs.mkdirSync(path.join(OUT, 'journal'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 2) + '\n');
fs.writeFileSync(path.join(OUT, 'private-words.json'), JSON.stringify({ note: 'Names of other people, places and threads in the bots\' chats. None of them may be on the card.', words: [...privateWords].filter((w) => w.trim().length >= 3 && !COMMON.has(w.toLowerCase()) && !ownBots.has(w.toLowerCase())).sort() }, null, 1) + '\n');
const sizes = [];
for (const id of botIds) {
  const { row, J, about } = journals[id];
  J.sort((a, b) => a[0] - b[0]);
  const lines = [`# ${id} · ${row.name} · PRIVATE: for choosing the card's highlights, never to post`, '',
    `Model: ${row.model || '?'} · channels: ${row.channels.join(', ') || '?'} · week: ${label} (${TZ})`,
    about ? `What it is for: ${about}` : '', '',
    `Numbers: ${row.actions} actions · ${row.model_turns} model turns · ${row.sub_agents} sub-agents (${row.routine_sub_agents} by routines, ${row.routine_raised} raised something) · ${row.messages_sent} messages sent · ${row.my_messages_to_it} messages from me to it · ${row.other_people_messages_handled} from other people · ${row.group_messages_heard} heard in groups, ${row.group_messages_posted} posted · ${row.pages} pages · ${row.hands} times it needed me · ~$${row.api_value_usd} at API prices`,
    '', 'Key: ← me · → it sent (last message of a run) · ⊕ sub-agent · ⚑ a sub-agent\'s report · ⟳ routine (nobody asked) · ▣ page · ✋🔑🔐 it needed me · ☾ while I was offline (6 h+ since my last message)'];
  let d = '';
  for (const [t, line] of J) {
    if (day(t) !== d) { d = day(t); lines.push('', `## ${d}`); }
    lines.push(`${hm(t)}${isOff(t) && !line.startsWith('←') ? ' ☾' : ''} ${line}`);
  }
  const text = lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, 'journal', `${id}.md`), text);
  sizes.push(`${id} ${Math.round(text.length / 1024)} KB`);
}
const t = stats.totals;
console.log(`week ${label} (${TZ}) · ${botIds.length} bot(s): ${botIds.join(', ')}
actions ${t.actions} (one every ${t.seconds_per_action} s) · model turns ${t.model_turns} · sub-agents ${t.sub_agents} · peak at once ${t.peak_working_at_once?.agents ?? 0}
needed me ${hands.total} (screen ${hands.screen_takeovers}, ${hands.screen_minutes} min · password pages ${hands.secret_pages} · sign-ins ${hands.sign_ins})
offline ${offline.hours} h in ${offline.windows} stretches: ${offline.actions} actions, ${offline.sub_agents} sub-agents
cost ~$${cost.api_value_usd} at API prices (subscriptions $${subs}, API keys $${api}) → suggested mode: ${cost.suggested_mode} · ${cost.model_families.join(' · ')}
wrote ${path.join(OUT, 'stats.json')}, ${path.join(OUT, 'private-words.json')}
journals (PRIVATE): ${sizes.join(', ')}${warnings.length ? '\nwarnings:\n- ' + warnings.join('\n- ') : ''}`);
