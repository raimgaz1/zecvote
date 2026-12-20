// ZecVote — private polls on Zcash shielded memos.
// Pure JS, no network, no keys. Works in the browser and in Node 18+.
//
// Idea in one paragraph:
//   The organizer creates a poll and N one-time ballot codes (tokens). Only the
//   SHA-256 hashes of the codes go into the public poll "manifest". Each voter
//   pays a tiny testnet amount to the organizer's SHIELDED address; the vote
//   travels inside the encrypted 512-byte memo:  ZV1|<pollId>|<option>|<token>.
//   Nobody watching the chain sees sender, amount or memo. The organizer (or any
//   auditor given the viewing key) reads the memos and tallies them here. The
//   published result lists one anonymous receipt per counted ballot, so every
//   voter can check that their own vote was counted, and everybody can recount.

import { sha256, buildURI, checkAddress, parseAmount, formatAmount } from './zcash.js';

const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });

export const hex = (bytes) => [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');
/** SHA-256 of a UTF-8 string, as hex. */
export const H = (s) => hex(sha256(te.encode(s)));

// ---------- base64url JSON (for links like #p=... and #r=...) ----------
export function b64uEncode(str) {
  let bin = '';
  for (const x of te.encode(str)) bin += String.fromCharCode(x);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64uDecode(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('bad base64url');
  const pad = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return td.decode(Uint8Array.from(atob(pad), (c) => c.charCodeAt(0)));
}

// ---------- ballot codes ----------
// 32 symbols without look-alikes (no I, O, 0, 1): 10 symbols = 50 bits of randomness.
export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function normToken(t) {
  const s = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== 10 || [...s].some((c) => !ALPHABET.includes(c))) return null;
  return s.slice(0, 5) + '-' + s.slice(5);
}
export function newToken(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const r = rand(10);
  let s = '';
  for (let i = 0; i < 10; i++) s += ALPHABET[r[i] & 31]; // 256 is a multiple of 32, so no bias
  return s.slice(0, 5) + '-' + s.slice(5);
}
export const tokenHash = (t) => H('ZV1/token/' + normToken(t)).slice(0, 24); // 96 bits
export const receiptOf = (pollId, t) => H('ZV1/receipt/' + pollId + '/' + normToken(t)).slice(0, 16);

// ---------- poll manifest ----------
/** Canonical (fixed key order) JSON of the manifest body, without id. */
function canonicalBody(m) {
  return JSON.stringify({
    v: 1,
    title: m.title,
    question: m.question,
    options: m.options,
    closes: m.closes,
    network: m.network,
    address: m.address,
    amount: m.amount,
    voters: m.voters,
  });
}
export const pollIdOf = (m) => H('ZV1/poll/' + canonicalBody(m)).slice(0, 10);

/**
 * Create a poll. Returns { manifest, tokens }. Tokens are secret: hand them out on
 * cards, one per eligible voter. Only their hashes go into the public manifest.
 */
export function createPoll({ title, question, options, closes = '', address, amount = '0.0001', voters = 10 }, rand) {
  title = String(title || '').trim();
  question = String(question || '').trim();
  options = (options || []).map((o) => String(o).trim()).filter(Boolean);
  if (!question) throw new Error('question is empty');
  if (options.length < 2 || options.length > 9) throw new Error('need 2 to 9 options');
  if (new Set(options).size !== options.length) throw new Error('options repeat');
  const a = checkAddress(address);
  if (!a.valid) throw new Error('address: ' + a.reason);
  if (!a.shielded) throw new Error('address must be shielded (Sapling or Unified), otherwise memos are not private');
  const z = parseAmount(String(amount));
  if (z <= 0n) throw new Error('amount must be above zero');
  voters = Number(voters);
  if (!Number.isInteger(voters) || voters < 1 || voters > 500) throw new Error('voters: 1..500');
  const tokens = [];
  const seen = new Set();
  while (tokens.length < voters) {
    const t = newToken(rand);
    if (!seen.has(t)) { seen.add(t); tokens.push(t); }
  }
  const body = {
    title, question, options, closes: String(closes || ''),
    network: a.network, address: address.trim(), amount: formatAmount(z),
    voters: tokens.map(tokenHash).sort(), // sorted: card order is not revealed
  };
  return { manifest: { id: pollIdOf(body), ...body }, tokens };
}

/** Check a manifest someone sent you: its id must match its content. */
export function verifyManifest(m) {
  if (!m || m.v !== undefined && m.v !== 1) throw new Error('unknown manifest version');
  const id = pollIdOf(m);
  if (m.id !== id) throw new Error('manifest id does not match its content (edited?)');
  if (!Array.isArray(m.options) || m.options.length < 2) throw new Error('manifest: bad options');
  const a = checkAddress(m.address);
  if (!a.valid || !a.shielded) throw new Error('manifest: address must be a valid shielded address');
  return true;
}

// ---------- ballots ----------
export const memoFor = (pollId, choice, token) => `ZV1|${pollId}|${choice + 1}|${normToken(token)}`;

/** Build the ZIP-321 payment request a voter opens in a Zcash wallet. choice is 0-based. */
export function ballotURI(m, choice, token) {
  verifyManifest(m);
  const t = normToken(token);
  if (!t) throw new Error('ballot code must be 10 letters/digits, like ABCDE-23456');
  if (!m.voters.includes(tokenHash(t))) throw new Error('this ballot code is not on the voter list of this poll');
  if (!(choice >= 0 && choice < m.options.length)) throw new Error('choose an option');
  return buildURI([{
    address: m.address,
    amount: parseAmount(m.amount),
    memo: memoFor(m.id, choice, t),
    label: 'ZecVote',
    message: `${m.title || 'Poll'}: ${m.options[choice]}`,
  }]);
}

// ---------- reading memos from a wallet export ----------
const MEMO_RE = /ZV1\|([0-9a-f]{10})\|([1-9])\|([A-Z2-9]{5}-?[A-Z2-9]{5})/g;
const HEX_PREFIX = '5a56317c'; // "ZV1|" in hex, as raw memo bytes appear in some exports

/**
 * Pull every ZecVote ballot memo out of whatever text the wallet gives you:
 * plain memo text, JSON from zingo-cli / zcash-cli (z_listreceivedbyaddress
 * shows memos as hex), CSV, or copied lines. Order is kept.
 */
export function extractBallots(text) {
  text = String(text || '');
  // Decode hex memos (z_listreceivedbyaddress "memo": "5a56317c...0000").
  const hexRe = new RegExp(HEX_PREFIX + '(?:[0-9a-f]{2})+', 'gi');
  text = text.replace(hexRe, (h) => {
    let s = '';
    for (let i = 0; i < h.length; i += 2) {
      const b = parseInt(h.slice(i, i + 2), 16);
      if (b === 0) break; // memo is zero-padded to 512 bytes
      s += String.fromCharCode(b);
    }
    return ' ' + s + ' ';
  });
  const out = [];
  for (const m of text.matchAll(MEMO_RE)) out.push({ pollId: m[1], choice: Number(m[2]) - 1, token: normToken(m[3]), raw: m[0] });
  return out;
}

// ---------- tally ----------
export const REASONS = {
  other_poll: 'ballot for another poll',
  not_on_list: 'ballot code not on the voter list',
  bad_option: 'option number does not exist',
  duplicate: 'ballot code already used (first vote counts)',
};

/**
 * Count ballots. Rule: one code = one vote, the first valid ballot of a code counts.
 * Returns a publishable result (no ballot codes inside, only receipts).
 */
export function tally(m, text) {
  verifyManifest(m);
  const list = new Set(m.voters);
  const used = new Set();
  const counts = m.options.map(() => 0);
  const receipts = [];
  const rejected = { other_poll: 0, not_on_list: 0, bad_option: 0, duplicate: 0 };
  const found = extractBallots(text);
  for (const b of found) {
    let why = null;
    if (b.pollId !== m.id) why = 'other_poll';
    else if (!b.token || !list.has(tokenHash(b.token))) why = 'not_on_list';
    else if (b.choice >= m.options.length) why = 'bad_option';
    else if (used.has(b.token)) why = 'duplicate';
    if (why) { rejected[why]++; continue; }
    used.add(b.token);
    counts[b.choice]++;
    receipts.push([receiptOf(m.id, b.token), b.choice + 1]);
  }
  receipts.sort((a, b) => (a[0] < b[0] ? -1 : 1)); // sorted: order of votes is not revealed
  const result = {
    v: 1,
    poll: m.id,
    question: m.question,
    options: m.options,
    eligible: m.voters.length,
    counted: receipts.length,
    counts,
    rejected,
    receipts,
  };
  return { ...result, hash: resultHash(result), seen: found.length };
}

export function resultHash(r) {
  return H('ZV1/result/' + JSON.stringify({
    v: 1, poll: r.poll, question: r.question, options: r.options, eligible: r.eligible,
    counted: r.counted, counts: r.counts, rejected: r.rejected, receipts: r.receipts,
  })).slice(0, 16);
}

/** Anyone can check a published result is consistent: hash, totals = receipts. */
export function checkResult(r) {
  const problems = [];
  if (resultHash(r) !== r.hash) problems.push('hash does not match the content');
  const c = r.options.map(() => 0);
  for (const [, ch] of r.receipts) { if (ch >= 1 && ch <= c.length) c[ch - 1]++; else problems.push('receipt with a bad option'); }
  if (c.join() !== r.counts.join()) problems.push('totals do not match the receipts');
  if (r.receipts.length !== r.counted) problems.push('counted does not match the receipts');
  if (new Set(r.receipts.map((x) => x[0])).size !== r.receipts.length) problems.push('repeated receipt');
  if (r.counted > r.eligible) problems.push('more votes than voters');
  return problems;
}

/** A voter checks their own ballot with their secret code. */
export function findMyVote(r, token) {
  const t = normToken(token);
  if (!t) return { ok: false, reason: 'bad_code' };
  const rc = receiptOf(r.poll, t);
  const hit = r.receipts.find((x) => x[0] === rc);
  return hit ? { ok: true, receipt: rc, choice: hit[1] - 1, option: r.options[hit[1] - 1] } : { ok: false, receipt: rc, reason: 'not_found' };
}
