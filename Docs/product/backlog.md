# Backlog: Blackjack Strategy Lab, first draft

_Owner: Priya Shah. Last updated: 2026-12-01. Stories: `user-stories.md`. Scope: `scope.md`._

**How to read this:** MoSCoW = **M**ust (the draft fails without it), **S**hould, **C**ould, **W**on't (this time).
Value, Effort and Risk are scored 1 (low) to 3 (high). We do risky Musts early so surprises show up early,
and we respect dependencies: rules before engine, engine before UI and simulator.

## Build order (the Musts, in sequence)
| # | Item | Story | Owner | V | E | R | Depends on | Why this position |
|---|---|---|---|---|---|---|---|---|
| 1 | Rules spec + default house rules confirmed (`Docs/blackjack/house-rules.md`), incl. hint reason texts and the open rule questions below | all | Vic | 3 | 1 | 1 | none | Every later item depends on the rules being right |
| 2 | Architecture ADRs: file layout, `CardSource` interface, round state model | all | Sam | 3 | 1 | 2 | 1 | One shared design keeps the engine independent of where cards come from |
| 3 | Local seeded shoe (`CardSource`) with 75% cut card | US-8, 9, 10 | Jordan | 3 | 1 | 1 | 2 | Cheap, and the engine tests, simulator and fallback all need it |
| 4 | Engine: hand totals, soft hands, legal actions, dealer play, splits, settlement + unit tests | US-2, 3, 4, 5 | Jordan, Rita | 3 | 3 | 3 | 1, 2, 3 | Biggest and riskiest piece; everything visible sits on it |
| 5 | Basic-strategy table + `hint(hand, upCard)` with reasons + cell-by-cell verification | US-6 | Jordan, Rita | 3 | 2 | 2 | 1, 4 | The simulator's basic player reuses it, so it must be right before item 9 |
| 6 | Deck of Cards API card source (timeout 5 s, `success` check, one shoe reused, full reshuffle) | US-1, 8 | Jordan | 3 | 2 | 3 | 2 | External network risk: find API surprises early |
| 7 | Playable table UI: bet, Deal, Hit, Stand, Double, Split, bankroll, results, Hint button | US-1 to 6 | Jordan | 3 | 2 | 2 | 4, 5, 6 | First thing the owner can actually see and play |
| 8 | Hi-Lo count panel + reshuffle message | US-7, 8 | Jordan | 3 | 1 | 1 | 6, 7 | Cheap once cards flow through one place |
| 9 | Simulator core in a Web Worker: basic + mimic players; flat, Martingale, Hi-Lo ramp betting; same-seed A/B; progress + cancel | US-10 | Jordan | 3 | 3 | 3 | 3, 4, 5 | Proves "we can test techniques"; speed and correctness are both risky |
| 10 | Simulator results: EV ± 95% margin, paired comparison, verdict, plain summary, sanity checks | US-11 | Jordan, Rita | 3 | 2 | 3 | 9 | Without margins the numbers can mislead the owner |
| 11 | Local fallback + `?source=local` + text card labels | US-9 | Jordan | 2 | 1 | 1 | 3, 6, 7 | Keeps the lab usable when the free API is down |
| 12 | Static-site readiness: relative paths, 0 console errors, deploy checklist; owner deploys manually | US-12 | Max, Rita | 3 | 1 | 1 | 7 to 11 | Last step; needs the owner's explicit "yes" for production |

Parallel work: items 9–10 can start as soon as items 3–5 are done, alongside the UI (items 6–8).

## Should (this draft if time allows)
| Item | V | E | R | Reason |
|---|---|---|---|---|
| End-to-end browser test in headless Chromium (deal, actions, hint, count, simulator) | 3 | 2 | 1 | Catches UI breakage before the owner sees it |
| Simulator extra stats: largest bet, largest drawdown for Martingale | 2 | 1 | 1 | Shows *why* Martingale is dangerous even when EV looks the same |
| Short "How to read these results" help text under the simulator | 2 | 1 | 1 | The owner is learning; margins need a plain explanation |

## Could (later list, ranked)
| Item | V | E | R | Reason |
|---|---|---|---|---|
| Index plays (Illustrious 18) as a third playing style | 3 | 2 | 2 | Next real counting lesson; needs a verified index table from Vic |
| More betting systems (Paroli, D'Alembert, Fibonacci, 1-3-2-6) | 2 | 1 | 1 | Cheap once Martingale works; same lesson repeated |
| House-rule settings in the UI (H17, 6:5, decks) | 2 | 2 | 2 | Changes the chart too; needs Vic's variant tables |
| Count practice / quiz mode | 2 | 2 | 1 | Learning aid, not needed to prove the lab |
| Results charts and risk-of-ruin | 2 | 2 | 1 | Numbers answer the question first |
| GitHub-to-Netlify automatic deploys | 1 | 1 | 1 | Owner deploys manually for now |

## Won't (this time)
Surrender, insurance UI, bet-ramp editor, multiple seats, saving sessions, mobile polish (decided "later");
real money, accounts, backend, database, multiplayer (out of the POC).

## Open rule questions for Vic (block item 1, defaults used until answered)
1. Can two different 10-value cards (K,Q) be split? Default: yes.
2. Martingale with doubles and splits: is the round's net result the win/loss signal? Default: yes.
3. Reference EV ranges for the sanity checks (basic −0.40% to −0.45%, mimic −5.0% to −6.0%) for our exact rules.
4. Hint reason sentences: one per chart region, written or approved by Vic.
