# ZecVote — private polls for student councils on Zcash

**Category:** Governance & Coordination · **Network:** Zcash testnet · **License:** MIT

## Team
- **Raim Gaziev** (solo), 3rd-year college student in Almaty — idea, product decisions, testing, demo.

## Project Description
Student councils, clubs, dorms and housing associations (ОСИ) vote all the time. Today they use a show of hands, Google Forms or a Telegram poll. In all of these somebody can see who voted how, or nobody can check the result.

**ZecVote** gives a small community a vote where:
- **nobody can see how you voted** — not the blockchain, and not even the organizer can tell who sent a ballot;
- **only eligible people vote, once** — one-time ballot codes, one code = one vote;
- **everyone can check the result** — every counted ballot gets an anonymous receipt, each voter finds theirs, anyone can recount, and auditors with the viewing key can re-tally from the chain.

How it works, step by step:
1. **Create.** The organizer writes the question and 2–9 options and gets N one-time ballot codes (50 bits each). The public poll **manifest** contains only SHA-256 hashes of the codes. The poll id is a hash of the whole manifest, so the question, options, address or voter list can't be changed quietly.
2. **Hand out.** The organizer prints the code cards and hands them out blindly (shuffle, draw from a box). The organizer doesn't know whose code is whose.
3. **Vote.** The voter opens the poll link, picks an option, types their code and gets a **ZIP-321 payment request** (QR + `zcash:` link) for 0.0001 TAZ to the organizer's **shielded** address. The vote travels in the encrypted memo: `ZV1|<pollId>|<option>|<code>`.
4. **Tally.** The organizer — or any observer who received the address's **viewing key** — exports incoming memos from the wallet and pastes them into the Tally tab (plain text, JSON, or `zcash-cli` hex memos all work). Rules: wrong poll, unknown code, bad option and second use of a code are rejected; the first valid ballot of a code counts.
5. **Publish and verify.** The result contains totals plus one receipt per counted ballot, `H("ZV1/receipt/" + pollId + "/" + code)`, sorted so vote order is hidden. A voter enters their code in the Verify tab and sees "your vote was counted as …". Anyone can check that totals equal the receipts and that the result hash matches.

**Who sees what**

| Who | Sees |
|---|---|
| Anyone on the blockchain | Nothing: sender, amount and memo are inside a shielded transaction |
| Organizer, auditors with the viewing key | Ballots (option + code), but not the sender's address |
| Everyone after publication | Totals and anonymous receipts |
| A voter | That their own vote was counted, and how it was recorded |

## Zcash Integration
- **Shielded transactions as ballots.** A ballot is a real Zcash payment to a Sapling or Unified address. Shielded notes hide the sender, the amount and the memo on chain, and the receiver does not learn the sender's address. Transparent addresses are refused when a poll is created.
- **Encrypted memo field as the ballot paper.** The 512-byte memo carries the vote (`ZV1|pollId|option|code`, about 30 bytes).
- **Viewing keys for auditable tallies.** The organizer can give the address's viewing key to observers (another council member, a teacher, a rival candidate). They can see and recount every ballot, but cannot spend. This is Zcash's selective disclosure used for governance.
- **ZIP-321 payment requests.** Ballots are standard `zcash:` URIs with `address`, `amount`, base64url `memo`, `label` and `message`, so they open in any ZIP-321 wallet (Zashi, Zingo, YWallet). The ZIP-321 code is tested against the official test vectors.
- **Address validation offline.** Unified (bech32m), Sapling (bech32) and transparent (base58check) addresses are checked, including checksums and network (testnet / mainnet).
- **Memo reading from real wallet exports.** The tally reads memo text, JSON from `zingo-cli`, and hex memos from `zcash-cli z_listreceivedbyaddress` (zero-padded 512-byte memos are decoded).

## Installation
Requirements: Node.js 18+ (for the server, tests and CLI) and a modern browser. No dependencies: the QR library is vendored in `vendor/`.
```bash
git clone <this repo> && cd zecvote
```

## Running the Project
- **Web app:** `npm start`, then open http://localhost:8080. (`server.mjs` is a tiny static server; the app itself runs fully in the browser.)
- **Deploy:** the repo has `render.yaml`. On Render choose *New → Blueprint* and pick the repo, or create a Node web service with start command `node server.mjs`.
- **CLI:**
```bash
node cli.mjs create <ztestsapling...or utest...> 30 "Question?" "Option 1" "Option 2"   # poll.json + codes.txt
node cli.mjs ballot poll.json 2 ABCDE-23456                                          # zcash: URI
node cli.mjs tally poll.json memos.txt                                               # result.json
node cli.mjs verify result.json ABCDE-23456
```
For a live trial use testnet: create a testnet wallet in Zashi or Zingo, get TAZ from a testnet faucet, put your own shielded testnet address into the poll and send ballots from another testnet wallet. The default address in the form is the example testnet address from the ZIP-321 specification.

The **Demo** button on the Tally tab generates memos the way an organizer's wallet would show them (including one double vote, one fake code and one ballot for another poll). It is clearly labeled as demo data.

## Testing
```bash
npm test
```
12 tests: ZIP-321 vectors and invalid URIs, address checksums, poll creation (codes never in the manifest, id bound to content, transparent addresses refused), ballot URI round-trip, memo extraction from text / JSON / hex, tally rules (other poll, unknown code, bad option, duplicate), receipts, result verification and tamper detection.

## Project Limitations
- **Code distribution is off-chain.** Privacy from the organizer depends on handing cards out blindly. If the organizer remembers who got which code, they can link votes to people.
- **Receipts allow proving your vote.** A voter can show their code to someone else, so vote-buying or pressure is possible (no coercion resistance).
- **Tally input is the wallet export.** The app does not connect to lightwalletd; the organizer or auditor pastes memos exported from their wallet. This keeps keys out of the app on purpose.
- **Deadline** is enforced by the organizer when exporting (by block height or date in the wallet), not by the app.
- **Fee per vote.** Each voter needs a little testnet ZEC; for real use the organizer would refund or sponsor it.
- Unified addresses are checked by HRP and checksum only; receivers inside the UA are not decoded.

## What was built when, and use of AI
- **Before the event:** nothing. The idea came up during Build Weekend.
- **During Build Weekend:** all code in this repository. The Zcash helpers in `src/zcash.js` (ZIP-321 and address checks) are shared with my Payments-category project ZecBonus, also written during Build Weekend.
- **AI tools:** the code, tests, UI texts and this README were written with major help from Claude (Anthropic) from my idea and requirements. I reviewed, ran and tested the project and can explain how it works; my notes are in `docs/how-it-works-ru.md`.
- **Third-party code:** `vendor/qrcode.mjs` — qrcode-generator 2.0.4 by Kazuhiko Arase, MIT license.

## License
MIT, see `LICENSE`.
