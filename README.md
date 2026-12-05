# KNOWFIVE

Five clues, one hidden crypto identity and a table of people trading information. Figure out what your rivals hold before predictions close. [Play KNOWFIVE](https://knowfive.pages.dev)

Choose **Play now** for an immediate guest match with a labeled practice opponent. For multiplayer, open **Arena** and choose **Public** to find another player or **Private** to invite someone with a room code. Each person needs their own session. Sign-in is optional for ordinary play. Culture is an upcoming expansion.

![Five-card showcase](docs/evidence/production-home.jpg)
![A guest match](docs/evidence/production-crypto-table.jpg)

## Playing a match

Open your pack and pick one of five clues to reveal to the whole room. Compare a rival with your own card, investigate one private clue, propose an exchange or sell a clue for 0.10–0.50 KNOW. An exchange needs a counteroffer and final confirmation. Dim candidates on your private board. Lock one identity and confidence level per rival before time runs out.

| Format | Candidates | Reveal | Investigate | Predict | Comparisons / exchanges per player |
|---|---:|---:|---:|---:|---:|
| Duel | 10 | 30 s | 120 s | 30 s | 1 each |
| Trio | 20 | 60 s | 180 s | 60 s | 2 each |

A correct call earns 25, 50, 75 or 100 points. A miss costs half the chosen points. Completed submissions outrank incomplete ones. Ties go to the earlier server-accepted submission. The winner takes the entry pool after a 5% fee. Trading changes the credit ledger independently of points. The initial allocation is 100 KNOW and entry costs 1 KNOW. All credits are simulated and non-redeemable.

**FIVE DROP** releases one clue at noon UTC each weekday. Registered entries open Friday noon and close Saturday noon. An entry costs 5 KNOW. Correct identity and bonus answers qualify, ordered by submission time. Five winners share the pool after the 5% fee in proportions of 40/25/15/12/8. With fewer qualifiers, their weights are normalized. If nobody qualifies, entries are refunded and the fee is zero. Guest judges can run an isolated accelerated cycle.

## How CoinGecko API is used

Coin and NFT markets supply eligible identities, logos and the market snapshot. Coin profiles add classifications, chains and consensus where recorded. NFT profiles supply artwork, collection characteristics, item supply and holder counts. Event cards join historical milestones to a canonical CoinGecko asset. Project and chain records support the historical facts, with individual sources attached to the clues.

Each room seals one snapshot before play. Candidate pools include thematic neighbours. The engine weights clues by the number of plausible candidates left, rejects hands that cannot resolve to one answer and checks whether a comparison or investigation adds information to a player's existing clues. The results reveal source links. Market or price changes after the deal cannot change the verdict. The Worker coalesces requests, caps retries and uses a bounded-age D1 cache.

## How Solana is used

Solana pool data from CoinGecko links canonical token identities to onchain mints. Optional registered accounts use Privy email or an external Solana wallet. Eligible email users receive an embedded wallet via Privy. The server verifies signed identity claims. Sealed deals and results have independently checkable SHA-256 commitments. Sponsored Devnet receipts and one-of-one achievement mints have separate eligibility and confirmation checks. The existing sponsor had zero lamports at Devnet slot 529487960. A local commitment alone is never presented as an onchain receipt.

## Running locally

Use Node 24.12 or later and npm. From a clean checkout, run the following in PowerShell. Copy the environment example into a private file and set the server's CoinGecko Pro key before refreshing profiles. Set the Privy app ID only if testing registration.

```powershell
npm ci
Copy-Item .env.example .dev.vars
npm run db:local
node --env-file=.dev.vars scripts/refresh-identities.mjs
npx wrangler d1 execute knowfive-data --local --file .local/identities/seed.sql
npm run dev:api
```

In a second terminal run `npm run dev` and open the Vite URL. It proxies API calls to the local Worker on port 8787. Run `npm run check`, `npm test`, `node scripts/audit-decks.mjs` and `npm run build`. With the local Worker running, `npm run test:e2e` plays a timed private match. Use `node scripts/check-secrets.mjs` after building to verify the private-file exclusion and scan tracked files and the public bundle.

Cloudflare Pages serves the client and forwards same-origin API and WebSocket traffic to a private Worker. A SQLite-backed Durable Object controls the room clock, game state and credit ledger. D1 stores provider snapshots, verified wallet links and blockchain operations. A scheduled Worker maintains weekly cycles.

## Hackathon submission

KNOWFIVE is an original Consumer Apps entry. The public repository begins on 3 December 2026, within the advertised build window. The game, intelligence engine, visual identity and Cloudflare implementation were developed for this project. The public app and source are ready for review. Independent human multiplayer testing, a real Privy account and wallet walkthrough, funded Devnet confirmation and the final video host link require separate verification. [Demo script and submission materials](docs/submission.md) · [Official Consumer Apps listing](https://superteam.fun/earn/listing/long-tail-consumer-apps-with-coingecko-data/)

[First-visit comprehension test](docs/comprehension-test.md) · [Captioned game demonstration](docs/evidence/KNOWFIVE-demo.mp4)

[Production dependency assessment](docs/dependency-review.md) covers all original audit entries and the remaining wallet SDK risk.
