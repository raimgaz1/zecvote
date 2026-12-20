#!/usr/bin/env node
// ZecVote command line: create a poll, make a ballot, tally a wallet export, verify a result.
// Usage:
//   node cli.mjs create <address> <voters> "Question" "Option 1" "Option 2" [...]   -> poll.json + codes.txt
//   node cli.mjs ballot poll.json <optionNumber> <CODE>                               -> zcash: URI
//   node cli.mjs tally poll.json memos.txt                                            -> result.json
//   node cli.mjs verify result.json [CODE]
import { readFileSync, writeFileSync } from 'node:fs';
import { createPoll, ballotURI, tally, checkResult, findMyVote } from './src/vote.js';

const [cmd, ...a] = process.argv.slice(2);
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
try {
  if (cmd === 'create') {
    const [address, voters, question, ...options] = a;
    const { manifest, tokens } = createPoll({ title: 'ZecVote', question, options, address, voters: Number(voters) });
    writeFileSync('poll.json', JSON.stringify(manifest, null, 2));
    writeFileSync('codes.txt', tokens.join('\n') + '\n');
    console.log(`poll ${manifest.id}: poll.json (public), codes.txt (secret, ${tokens.length} codes)`);
  } else if (cmd === 'ballot') {
    console.log(ballotURI(json(a[0]), Number(a[1]) - 1, a[2]));
  } else if (cmd === 'tally') {
    const r = tally(json(a[0]), readFileSync(a[1], 'utf8'));
    const { seen, ...pub } = r;
    writeFileSync('result.json', JSON.stringify(pub, null, 2));
    r.options.forEach((o, i) => console.log(`${i + 1}. ${o}: ${r.counts[i]}`));
    console.log(`counted ${r.counted}/${r.eligible}, memos seen ${seen}, rejected ${JSON.stringify(r.rejected)}, hash ${r.hash} -> result.json`);
  } else if (cmd === 'verify') {
    const r = json(a[0]);
    const p = checkResult(r);
    console.log(p.length ? 'INCONSISTENT: ' + p.join('; ') : `OK: totals match ${r.receipts.length} receipts, hash ${r.hash}`);
    if (a[1]) { const v = findMyVote(r, a[1]); console.log(v.ok ? `your vote is counted as: ${v.option} (receipt ${v.receipt})` : `not found (expected receipt ${v.receipt})`); }
  } else {
    console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 8).join('\n'));
  }
} catch (e) { console.error('error:', e.message); process.exit(1); }
