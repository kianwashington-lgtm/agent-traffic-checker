# Agent traffic checker

Find out whether AI agents are already using your API, before you decide to charge them per call.

It reads your web server's access log and tells you:

- how many requests come from AI assistants (a person asked ChatGPT, Claude or Perplexity to fetch something), AI crawlers, and scripts or HTTP libraries
- which agents, and which paths they use most
- how often agents hit a paywall or limit (401, 402, 403, 429): the clearest sign that some of them would pay per call

It runs on your own machine. Nothing is sent anywhere, and query strings are dropped so keys in URLs are never kept.

## Use

Needs Node.js 18 or later. No install, no dependencies.

```
node check.mjs /var/log/nginx/access.log
```

Several files or a pipe work too:

```
node check.mjs access.log access.log.1
zcat access.log.*.gz | node check.mjs
```

Your log must be in the standard "combined" format (the nginx and Apache default). Lines in other formats are counted as skipped.

Check it works: `node test.mjs`

## Limits

- Counts are rough. Agents are spotted by the name they send (their user agent). Agents that hide or fake it are missed, and the "scripts" group also includes ordinary developer scripts.
- The agent list is in `check.mjs` (`AGENTS`); new agents appear often, so add names as you see them.

## License

MIT. Made by Kian, independent; not affiliated with any AI company, Coinbase or the x402 Foundation.
