# Project Status

_Maintained by Professor Ellis Grant (orchestrator)._

## Current phase
**First draft complete. QA verdict: SHIP.** On `main`, ready for the owner's manual Netlify deploy
(see `Docs/deploy-guide.md`).

## Task board
| # | Task | Owner | Status |
|---|---|---|---|
| 1 | POC scope, user stories, backlog (`Docs/product/`) | Priya (product-owner) | done |
| 2 | Rules, strategy chart, counting/betting, expected results (`Docs/blackjack/`) | Vic (blackjack-expert) | done |
| 3 | Architecture + ADRs 0001–0004 (`Docs/architecture.md`, `Docs/adr/`) | Sam (solution-architect) | done |
| 4 | netlify.toml + manual deploy guide | Max (netlify-engineer) | done |
| 5 | Build engine, card sources, simulator, UI, unit tests (`site/`, `tests/`) | Jordan (game-developer) | done |
| 6 | Engine correctness review; reference figures corrected; hint wording | Vic | done |
| 7 | Independent QA (`Docs/qa/qa-report-first-draft.md`) | Rita (qa-tester) | done: SHIP |
| 8 | Fixes: hint wording, API fallback ≤ 5 s, QA minors M1–M4 | Jordan | done |
| 9 | Deploy to Netlify | Owner (manual) | todo |

## Evidence
- `npm test`: 190 tests, 189 pass, 0 fail, 1 todo (H17 strategy overlay, out of scope).
- Strategy chart vs code: 0 mismatches (independent encoding). Browser: 141/141 checks.
- Basic strategy, 10M hands: −0.403% ± 0.072% (seed 777), within the −0.48% to −0.34% band.

## Known limitations / later
- Live Deck of Cards API never exercised from the build container (network-blocked); tested with a mock + local shoe. Do the smoke test in `Docs/deploy-guide.md` after deploying.
- Not in first draft: insurance, surrender, index plays (Illustrious 18), H17 strategy, house-rule settings UI.
- Open owner questions from Priya: count panel default hidden? chips vs dollars? which comparison first? what's next from the Later list?

## Decisions log
- 2026-12-01: Deck of Cards API chosen as the card source for the playable game (see `Docs/deck-of-cards-api-research.md`).
- 2026-12-01: Hosting on Netlify as a static site; agent team created (see `Docs/agent-team-design.md`).
- 2026-12-01: ADR 0001: static site of plain HTML/CSS/ES modules, no framework, no build step, no backend (see `Docs/adr/0001-static-site-no-framework.md`).
- 2026-12-01: ADR 0002: all dealing goes through one CardSource interface; API for play with automatic local-shoe fallback, `?source=local` to force it (see `Docs/adr/0002-card-source-interface.md`).
- 2026-12-01: ADR 0003: unit tests use Node's built-in `node:test`, run with `npm test` = `node --test tests/*.test.js` (see `Docs/adr/0003-node-test-runner.md`).
- 2026-12-01: ADR 0004: simulator runs in a module Web Worker on a mulberry32-seeded, Fisher–Yates-shuffled local shoe (see `Docs/adr/0004-simulator-web-worker-seeded-rng.md`).
- 2026-12-01: First-draft "Hi-Lo" = basic strategy + 1–8 bet ramp, no index plays (Vic), enabling an exact same-seed test.
- 2026-12-01: True count floored, not rounded; Vic's reference figures corrected accordingly.
- 2026-12-01: Mid-round API failure continues on a fresh local shoe (count reset) rather than refunding (accepted for first draft).
- 2026-12-01: Money displays with two decimals (QA M2).
