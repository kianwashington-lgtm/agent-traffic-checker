#!/usr/bin/env node
// Agent traffic checker: reads a web server access log (nginx/Apache "combined" format)
// and reports how much traffic comes from AI agents, which paths they use, and how often
// they hit a paywall or limit (402/401/403/429). Runs locally; nothing is sent anywhere.
// Usage: node check.mjs access.log [more.log ...]   (or pipe a log in on stdin)

import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

// shortcut: matches self-declared user agents only; agents that hide or fake their UA are missed. Extend the list as new agents appear.
export const AGENTS = [
  // user-triggered fetches: a person asked an AI assistant to read this page or API right now
  ['assistant', /ChatGPT-User|Claude-User|Perplexity-User|MistralAI-User|DuckAssistBot/i],
  // AI crawlers and search indexers
  ['ai-crawler', /GPTBot|OAI-SearchBot|ClaudeBot|Claude-SearchBot|anthropic-ai|PerplexityBot|CCBot|Bytespider|Amazonbot|meta-externalagent|cohere-ai|YouBot/i],
  // HTTP libraries and CLIs: scripts, SDKs and many agent frameworks (also ordinary developer scripts)
  ['script', /python-requests|python-httpx|aiohttp|axios|node-fetch|undici|Go-http-client|okhttp|curl\/|Wget|libwww-perl|Java\//i],
];

// combined log: ip - user [time] "METHOD path HTTP/x" status bytes "referer" "user-agent"
const LINE = /^\S+ \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"/;
const LIMIT_CODES = new Set(['401', '402', '403', '429']);

export function classify(ua) {
  for (const [kind, re] of AGENTS) { const m = ua.match(re); if (m) return [kind, m[0]]; }
  return ['other', null];
}

export function analyse(lines) {
  const r = { total: 0, unparsed: 0, byKind: {}, byAgent: {}, paths: {}, limited: {}, first: null, last: null };
  for (const line of lines) {
    if (!line.trim()) continue;
    const m = line.match(LINE);
    if (!m) { r.unparsed++; continue; }
    const [, time, , rawPath, status, ua] = m;
    r.total++;
    r.first ??= time; r.last = time;
    const [kind, name] = classify(ua);
    r.byKind[kind] = (r.byKind[kind] || 0) + 1;
    if (kind === 'other') continue;
    const path = rawPath.split('?')[0]; // drop query strings: they can carry keys or personal data
    r.byAgent[name] = (r.byAgent[name] || 0) + 1;
    r.paths[path] = (r.paths[path] || 0) + 1;
    if (LIMIT_CODES.has(status)) r.limited[`${status} ${path}`] = (r.limited[`${status} ${path}`] || 0) + 1;
  }
  return r;
}

const top = (o, n = 10) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) : '0.0') + '%';

export function report(r) {
  const agentTotal = r.total - (r.byKind.other || 0);
  const out = [
    `Requests read: ${r.total}${r.unparsed ? ` (${r.unparsed} lines not in combined format, skipped)` : ''}`,
    ...(r.first ? [`Period: ${r.first} to ${r.last}`] : []),
    `From AI agents and scripts: ${agentTotal} (${pct(agentTotal, r.total)})`,
    `  user-triggered AI assistants: ${r.byKind.assistant || 0}`,
    `  AI crawlers: ${r.byKind['ai-crawler'] || 0}`,
    `  scripts / HTTP libraries: ${r.byKind.script || 0}`,
    '', 'Top agents:', ...top(r.byAgent).map(([k, v]) => `  ${v}  ${k}`),
    '', 'Paths agents use most:', ...top(r.paths).map(([k, v]) => `  ${v}  ${k}`),
    '', 'Agent requests that hit a paywall or limit (401/402/403/429):',
    ...(Object.keys(r.limited).length ? top(r.limited).map(([k, v]) => `  ${v}  ${k}`) : ['  none']),
    '', 'Counts are rough: they rely on how clients name themselves.',
  ];
  return out.join('\n');
}

async function readLines(files) {
  const streams = files.length ? files.map((f) => createReadStream(f)) : [process.stdin];
  const lines = [];
  for (const s of streams) for await (const l of createInterface({ input: s, crlfDelay: Infinity })) lines.push(l);
  return lines;
}

if (process.argv[1]?.endsWith('check.mjs')) {
  readLines(process.argv.slice(2))
    .then((lines) => console.log(report(analyse(lines))))
    .catch((e) => { console.error(`Could not read the log: ${e.message}`); process.exit(1); });
}
