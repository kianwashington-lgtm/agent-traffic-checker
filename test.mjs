// Self-check: node test.mjs
import assert from 'node:assert/strict';
import { analyse, classify, report } from './check.mjs';

const log = [
  '1.2.3.4 - - [23/Dec/2026:10:00:00 +0000] "GET /v1/route?key=SECRET HTTP/1.1" 200 512 "-" "Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)"',
  '1.2.3.5 - - [23/Dec/2026:10:01:00 +0000] "GET /v1/route HTTP/1.1" 429 10 "-" "python-requests/2.32.3"',
  '1.2.3.6 - - [23/Dec/2026:10:02:00 +0000] "GET /pricing HTTP/1.1" 200 900 "-" "Mozilla/5.0 (compatible; ClaudeBot/1.0)"',
  '1.2.3.7 - - [23/Dec/2026:10:03:00 +0000] "GET / HTTP/1.1" 200 900 "-" "Mozilla/5.0 (Windows NT 10.0) Firefox/133.0"',
  'not a log line',
  '',
];

assert.deepEqual(classify('Claude-User/1.0'), ['assistant', 'Claude-User']);
assert.deepEqual(classify('Mozilla/5.0 Firefox/133.0'), ['other', null]);

const r = analyse(log);
assert.equal(r.total, 4);
assert.equal(r.unparsed, 1);
assert.deepEqual(r.byKind, { assistant: 1, script: 1, 'ai-crawler': 1, other: 1 });
assert.equal(r.paths['/v1/route'], 2, 'query strings are dropped');
assert.ok(!JSON.stringify(r).includes('SECRET'), 'no query values kept');
assert.deepEqual(r.limited, { '429 /v1/route': 1 });

const text = report(r);
assert.match(text, /From AI agents and scripts: 3 \(75\.0%\)/);
assert.match(text, /429 \/v1\/route/);
console.log('ok\n\n' + text);
