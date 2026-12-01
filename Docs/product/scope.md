# Scope: Blackjack Strategy Lab, first draft (POC)

_Owner: Priya Shah (Product Owner). Last updated: 2026-12-01. Status: baseline scope; the owner has not added extra input yet._

## The one-sentence goal
One static web page on Netlify where the owner can **play** blackjack with real card images and
**test** techniques with a fast simulator, so they can see with numbers (not luck) which techniques work.

**Done for this draft** = every story in `user-stories.md` passes its acceptance criteria and the
success metrics below hold.

## Decisions already made
| Topic | Decision |
|---|---|
| Hosting | Static site in `site/`, deployed to Netlify **manually by the owner** |
| Tech | Plain HTML, CSS and ES-module JavaScript. No framework, no build step, no backend |
| Cards (playable game) | Deck of Cards API (`deckofcardsapi.com`), one 6-deck shoe reused until the cut card |
| Cards (simulator) | Local seeded shoe in our own code (never the API) |
| Simulation size | 1,000,000 hands per strategy by default |
| House rules | 6 decks, dealer stands on soft 17 (S17), double after split (DAS), blackjack pays 3:2, no surrender, 75% penetration (reshuffle when fewer than 78 of 312 cards remain). Full rule details to confirm with Vic |

## In (this draft)
1. Play one seat against the dealer with API cards and card images (dealer hole card face down).
2. Actions: hit, stand, double, split. Buttons are enabled only when the action is legal.
3. Bets, payouts and a bankroll (starts at 1,000 chips; resets on page reload).
4. Basic-strategy **Hint** button that shows the best action **and a one-line reason**.
5. Hi-Lo panel: running count, true count, decks remaining. Can be shown or hidden.
6. Reshuffle at the cut card (between rounds only), with the count reset to 0.
7. Local-shoe fallback when the API is unreachable, and `?source=local` to force it.
8. Simulator comparing **two** strategies side by side on the same seed. Choices:
   - Playing style: **Basic strategy**, **Mimic the dealer**.
   - Betting: **Flat**, **Martingale**, **Hi-Lo bet ramp** (fixed 1-2-4-6-8 ramp).
   - Results: EV ± 95% margin for each, the difference, and a plain-language verdict.
9. Site works as plain static files, ready for the owner's manual Netlify deploy.

## Later (great ideas, not this draft)
| Idea | Why it waits |
|---|---|
| Surrender | Rule option with a small edge effect; adds a button and states. Already decided "later" |
| Insurance / even-money UI | Insurance is a losing bet without counting; adds a whole decision step. Already decided "later" |
| Index plays (Illustrious 18) | Needs a verified index table first; strategy-only comparisons come first |
| Other betting systems (Paroli, D'Alembert, Fibonacci, 1-3-2-6) | Martingale already proves the point; each extra one is cheap later |
| Bet-ramp editor | The fixed ramp is enough to show counting works |
| House-rule settings in the UI (H17, 6:5, decks) | Changes the strategy chart too; needs Vic's variant tables |
| Charts of results, risk of ruin, session-outcome histograms | Numbers with margins answer the question first |
| Count practice / quiz mode | Nice for learning, not needed to prove the lab works |
| Multiple seats, saving sessions, mobile polish | Not needed to prove "we can test techniques" |
| Automatic deploys from GitHub (CI) | The owner deploys manually for now |

## Out (not in this POC)
Real money or payments, accounts or logins, any backend or database, multiplayer, ads or analytics.

## Success metrics (how we know the draft worked)
| # | Metric | How it's measured | Checked by |
|---|---|---|---|
| 1 | Playable | A full round (deal, actions, dealer, payout) works with API cards on the Netlify URL | Rita (browser test), owner |
| 2 | Correct | 100% of engine unit tests pass; the hint matches Vic's chart in every cell | Rita |
| 3 | Trustworthy simulation | Basic strategy, flat bet, 1,000,000 hands, default rules: the 95% interval overlaps Vic's reference range (about −0.40% to −0.45%) | Rita |
| 4 | Comparative | The owner can run A vs B and see whether the difference is statistically meaningful | Rita, owner |
| 5 | Simple | No framework, no backend, no build step; each JS file has a header comment saying what it does | Sam, Rita |
