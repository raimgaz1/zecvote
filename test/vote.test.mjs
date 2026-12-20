import test from 'node:test';
import assert from 'node:assert/strict';
import { createPoll, verifyManifest, ballotURI, memoFor, extractBallots, tally, checkResult, findMyVote, normToken, tokenHash, receiptOf, b64uEncode, b64uDecode } from '../src/vote.js';
import { parseURI } from '../src/zcash.js';

const SAP = 'ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez';
const TADDR = 'tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU';
const base = { title: 'Студсовет', question: 'Куда потратить бюджет?', options: ['Кофемашина', 'Хакатон', 'Спортзал'], address: SAP, voters: 5 };

test('poll creation: hashes only, id bound to content', () => {
  const { manifest: m, tokens } = createPoll(base);
  assert.equal(tokens.length, 5);
  assert.equal(new Set(tokens).size, 5);
  for (const t of tokens) assert.match(t, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.deepEqual([...m.voters].sort(), tokens.map(tokenHash).sort());
  assert.ok(!JSON.stringify(m).includes(tokens[0]), 'codes must not be in the manifest');
  assert.equal(m.network, 'testnet');
  assert.ok(verifyManifest(m));
  assert.throws(() => verifyManifest({ ...m, options: ['A', 'B', 'C', 'D'] }), /does not match/);
});

test('poll creation rejects transparent address and bad options', () => {
  assert.throws(() => createPoll({ ...base, address: TADDR }), /shielded/);
  assert.throws(() => createPoll({ ...base, options: ['one'] }), /2 to 9/);
  assert.throws(() => createPoll({ ...base, options: ['A', 'A'] }), /repeat/);
  assert.throws(() => createPoll({ ...base, address: SAP.slice(0, -1) + 'q' }), /address/);
});

test('ballot is a valid ZIP-321 request with the vote in the memo', () => {
  const { manifest: m, tokens } = createPoll(base);
  const uri = ballotURI(m, 1, tokens[0].toLowerCase().replace('-', ''));
  const [p] = parseURI(uri);
  assert.equal(p.address, SAP);
  assert.equal(p.amount, 10000n); // 0.0001 ZEC
  assert.equal(p.memo, `ZV1|${m.id}|2|${tokens[0]}`);
  assert.ok(p.addressInfo.shielded);
  assert.throws(() => ballotURI(m, 1, 'ABCDE-FGHJK'), /not on the voter list/);
  assert.throws(() => ballotURI(m, 7, tokens[0]), /choose/);
});

test('extract ballots from text, JSON and hex memos', () => {
  const memo = 'ZV1|0123456789|2|ABCDE-FGHJK';
  const hexMemo = [...new TextEncoder().encode(memo)].map((b) => b.toString(16).padStart(2, '0')).join('') + '00'.repeat(20);
  const text = `{"memo":"${hexMemo}"}\n{"memos":["${memo}"]}\nnoise ZV1|zzz|1|AAAAA-AAAAA`;
  const got = extractBallots(text);
  assert.equal(got.length, 2);
  assert.equal(got[0].token, 'ABCDE-FGHJK');
  assert.equal(got[1].choice, 1);
});

test('tally: counts, rejects, receipts, verification', () => {
  const { manifest: m, tokens } = createPoll(base);
  const other = createPoll(base).manifest;
  const memos = [
    memoFor(m.id, 0, tokens[0]),
    memoFor(m.id, 1, tokens[1]),
    memoFor(m.id, 1, tokens[2]),
    memoFor(m.id, 2, tokens[2]), // duplicate: first vote counts
    memoFor(m.id, 0, 'ABCDE-FGHJK'), // not on list
    memoFor(other.id, 0, tokens[3]), // other poll
    `ZV1|${m.id}|9|${tokens[4]}`, // bad option
  ].join('\n');
  const r = tally(m, memos);
  assert.deepEqual(r.counts, [1, 2, 0]);
  assert.equal(r.counted, 3);
  assert.deepEqual(r.rejected, { other_poll: 1, not_on_list: 1, bad_option: 1, duplicate: 1 });
  assert.equal(r.receipts.length, 3);
  assert.ok(!JSON.stringify(r).includes(tokens[0]), 'codes must not be in the result');
  assert.deepEqual(checkResult(r), []);
  const mine = findMyVote(r, tokens[2]);
  assert.equal(mine.ok, true);
  assert.equal(mine.option, 'Хакатон');
  assert.equal(findMyVote(r, tokens[4]).ok, false);
  const forged = { ...r, counts: [3, 0, 0] };
  assert.ok(checkResult(forged).length > 0);
  // Recount by an auditor with the same memos gives the same hash.
  assert.equal(tally(m, memos).hash, r.hash);
});

test('helpers', () => {
  assert.equal(normToken('abcde fghjk'), 'ABCDE-FGHJK');
  assert.equal(normToken('ABCDE-FGHJ0'), null);
  assert.equal(b64uDecode(b64uEncode('Привет ✨')), 'Привет ✨');
  assert.equal(receiptOf('0123456789', 'ABCDE-FGHJK').length, 16);
});
