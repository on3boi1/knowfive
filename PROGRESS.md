# KNOWFIVE implementation record
## Resume checkpoint
The workspace contains the data adapters, revision-pinned Culture source, identity modules, artwork, match rules, SQLite credit ledger, guest sessions and room transport. Root Wrangler configuration and the Git-ignored private configuration are adjacent. The previous CoinGecko connectivity check succeeded. 
## Initial verification queue (superseded by the milestones below)
Exercise full guest matches and ledger settlement. Finish the browser controller, optional Privy login, weekly competition, profile and achievements. Run focused tests, production build, browser checks, security and deployment verification. Production publication is pending.

## Guest engine milestone
Both focused Duel and Trio tests pass using distinct guest accounts and real Culture decks. Each covers sealed cards, opening disclosure, bilateral trades, clue sales, investigation, comparison, chat moderation, predictions and SQLite ledger settlement. Browser transport remains to be exercised.

## Browser client and transport milestone
The Pages client builds, TypeScript passes, and a Playwright API test completed a real, timed, two-person guest match against Wrangler. It verified private rooms, paid clue delivery, both-sided exchange, predictions, settlement, profile balance and feedback. Privy loads on explicit sign-in. Five Drop and badge routes are connected. Production account, deployment and browser interaction are being verified.

## Production baseline and redesign
The permanent Pages hostname and private Worker are live. Chrome verified a CoinGecko Pro deal, live WebSocket updates and private investigation. The first source release is on GitHub. The redesign changes Trio pacing to 60/180/60 seconds and retains Duel 30/120/30. Current work covers attributable identity art, clue quality, the five-card gallery and responsive table controls.

## Crypto-first milestone
All five Crypto divisions have sourced rosters. Culture has been removed from new room, entry and competition paths while its existing implementation remains. The identity catalogue covers 64 rows per market category, and Crypto Events has 25 documented milestones, with historical prices available for 16. The clue checks passed all 40,000 tested subsets across 500 freshly generated packs. The five-card front/back gallery, mobile menu, private dossier, table clock and result reveal have replaced the earlier UI. Live release verification follows.

## Collectible and table redesign
The five showroom identities are Bitcoin, CryptoPunks, The Merge, Dogecoin and Solana. The original aperture and outlined wordmark have SVG, PNG and social exports. Manrope and Instrument Serif are served locally. Every card has an identity face and a dossier with a text fallback. The gallery supports touch, keyboard, pause and a larger inspection view. The game uses the same card construction and displays a server-deadline clock. Results include clue sources, credit movements and local SHA-256 verification against the opening commitment.

The focused pack audit generated 500 Crypto packs and checked 40,000 clue subsets. All assigned five-clue hands resolved to one answer and the first two clues left two or three decoys. Four focused tests passed for two- and three-seat settlement, Privy token verification and signed Devnet transaction construction. The latter is an offline wire-format test.

The existing Devnet sponsor is GwkVvJtBLDrFj8DaB2ZpMkLSoP5Dw1sTzKQ1HyHdzTcX. The verified balance was zero. The public RPC returned HTTP 410. No second signer was created. Public-address-only funding and production checks continue.

## Production verification · 4 December 2026
The previous Pages homepage served a different logo, entry bundle and stylesheet and returned HTML for the Bitcoin artwork. Production deployment b64f9cb6-7ebe-4e3e-ba84-5c198d43bb49 published the saved redesign to https://knowfive.pages.dev at 03:55:04 UTC. The home document, entry assets, both display fonts, brand files and all five hero images matched local build bytes in 15 separate reads. The private Worker version is 029d7b45-5bd5-40e4-86bc-a74ba317ef56.

Chrome rendered five loaded artworks, three identity faces and two dossier backs. The featured card flipped into a readable five-clue file. The homepage fit 360, 390, 768, 1024, 1366, 1440 and 1920 px viewport settings in both themes. The mobile menu opened and reached Arena. A guest NFT Trio used a live WebSocket, displayed 20 candidates, started investigation at 3:00 and delivered an acquired private clue. Screenshots in docs/evidence were captured from the permanent Pages origin.

A Playwright transport test completed a private production Crypto Events Duel with two independent guest sessions, bilateral exchange, a 0.30 KNOW clue sale, predictions and settlement. The pre-match commitment and final result both verified. The resulting SHA-256 digest was 5709cb24eb6f0a458e8312624b2ae75a0118986a3326ddf4a99cae9ba8e97017. Five HTTP samples gave median times of 206 ms for the homepage and 216 ms for the session endpoint. The entry bundle measured 21,846 gzip bytes and CSS 13,911 gzip bytes. The Git exclusion and tracked-source plus build exact-value scan passed.

The funded Devnet mint, public Devnet receipt and an end-user Privy sign-in still require independent evidence. Account funding is restricted to a public-address-only faucet. Real funds remain disabled.
## 4 December 2026 — Category stages and guided match

The entrance now uses five original day and night sets and the existing CoinGecko identity images. The Crypto-first release has three face-up cards, two dossiers and a user-controlled pause. Desktop pointer focus and phone-sized tap inspection use the same card. The six-step guided example demonstrates disclosure, investigation, a simulated sale, prediction and settlement. The header, live countdown and mobile table panels stay accessible as the player changes views.

The existing type system from the category-stage build (Archivo Black and Manrope) carries through the spacing pass. Two supplied Infer-IQ recordings and the original visual reference board informed the spacing and motion. Three local composition studies preceded implementation. No reference footage or artwork was added to the application.

TypeScript, all four focused tests and 40,000 clue-subset checks across 500 packs passed. A real two-guest local Worker match completed in 2.1 minutes with exchange, purchase, prediction, settlement and feedback. The previous production Trio and accelerated FIVE DROP runs also settled. Live Devnet receipt and achievement mint verification still require Devnet funds for the existing sponsor. A registered email session and embedded wallet still need confirmation in Privy.
Foreground Chrome measured the release bundle over 13.6 seconds at each size. At 1366 × 768 it averaged 59.7 fps. At 390 × 844 it averaged 59.3 fps. The 95th-percentile frame interval was 17 ms in both runs. All six scroll states appeared, the sticky header remained at y=0, and opening and closing a dossier moved the stage boundary by 0 px. All seven viewport checks from 360 × 800 through 1920 × 1080 had zero horizontal overflow. Keyboard pause disabled transitions while all six chapters remained readable. The recorded viewport walkthrough is in `docs/evidence/scroll walkthrough.mp4`.

The built-in ImageGen produced the original environment plates in `web/public/worlds/`. The art direction was five folded metal sheets for currencies, resin pixel blocks for NFTs, folded maps for events, screen-printed discs for memecoins and a perforated lattice for protocols, photographed in separate daylight and night settings. Identity artwork comes from CoinGecko.

## Final release · 4 December 2026

Removed the fixed market-cap comparison. The server now compares the remaining plausible candidates, retains missing values as possible, remembers recent dimensions per player and category, and preserves unused research when there is no new evidence. All five Crypto catalogues pass the expanded audit. One run generated 1,000 packs, checked 80,000 clue subsets, 128,888 useful comparisons and 259,054 possible investigations. All 12,500 assigned clues avoided spelling and ticker-length trivia.

The table now groups research above the clues, shows market prices separately, and presents all four confidence choices together. Phase changes dismiss expired clue actions. Hover, blur, tab visibility and touch inspection now reset appropriately. Six focused tests passed, including the stale dialog and the UTC weekly cutoff, six simultaneous-time qualifying entries, five prizes, fee and repeated settlement. TypeScript, production build and tracked-source/bundle secret scan passed. Native wallet verification can now update after Privy delivers a late identity token. The sponsor had zero lamports at confirmed Devnet slot 529487960. Independent humans, a completed real Privy wallet session, live mint and hosted submission video remain unverified.

## First-visit release · 5 December 2026

Two independent visitors reported that they could not understand the opening. The homepage now explains private cards, deduction and scoring before the rotating cards. A three-step explanation and a worked Dogecoin example precede the scroll demonstration. The first match offers phase-specific, dismissible tips that can be restored in How to Play. FIVE DROP explains its UTC entry window, qualifications, fee and payouts.

The prior release settled an automated public Trio and private Duel on the permanent origin and passed an accelerated five-clue weekly cycle. The real practice screen closed the opening dialog when the server clock changed. Five production category deals each returned 10 identities and five source-backed clues. A practice opponent had disclosed a uniquely identifying clue, so practice now chooses a broad opening clue. All ten focused tests, including the new practice, guidance, interrupted-inspection and incomplete-scoring regressions, passed. The intelligence audit checked 80,000 clue subsets. Onboarding comprehension still requires independent participants.

The initial homepage rendered three times. It now renders once and updates the navigation when the session arrives. Fresh ordinary navigation reuses the session for 30 seconds; protected operations always use server authorization. Concurrent room updates coalesce while preserving a trailing read. Achievement history uses one query for hands and guesses. The preloaded title font shrank from 90,988 to 18,604 bytes. The preceding desktop frame sample was 41.2 fps on this machine with stable inspection height. The latest production-only npm audit reported 17 high and six moderate package findings, including transitive Solana and Privy dependencies. Live wallet and Devnet funding checks remain open. See docs/comprehension-test.md for the independent test and docs/submission.md for submission materials.
