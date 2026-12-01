# Project Status

_Maintained by Professor Ellis Grant (orchestrator)._

## Current phase
Team assembled. No code yet. Waiting for the owner's first instructions.

## Task board
| # | Task | Owner | Status |
|---|---|---|---|
| | | | |

## Decisions log
- 2026-12-01: Deck of Cards API chosen as the card source for the playable game (see `Docs/deck-of-cards-api-research.md`).
- 2026-12-01: Hosting on Netlify as a static site; agent team created (see `Docs/agent-team-design.md`).
- 2026-12-01: ADR 0001: static site of plain HTML/CSS/ES modules, no framework, no build step, no backend (see `Docs/adr/0001-static-site-no-framework.md`).
- 2026-12-01: ADR 0002: all dealing goes through one CardSource interface; API for play with automatic local-shoe fallback, `?source=local` to force it (see `Docs/adr/0002-card-source-interface.md`).
- 2026-12-01: ADR 0003: unit tests use Node's built-in `node:test`, run with `npm test` = `node --test tests/*.test.js` (see `Docs/adr/0003-node-test-runner.md`).
- 2026-12-01: ADR 0004: simulator runs in a module Web Worker on a mulberry32-seeded, Fisher–Yates-shuffled local shoe (see `Docs/adr/0004-simulator-web-worker-seeded-rng.md`).
