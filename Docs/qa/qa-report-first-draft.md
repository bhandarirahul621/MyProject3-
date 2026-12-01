# QA report: Blackjack Strategy Lab, first draft

_Tester: Rita Vance (qa-tester) · 2026-12-01 · Rule set LAB-6D-S17 · Node v22.23.5, Playwright + headless Chromium_

> "Trust, but verify." Everything below was rerun by me. Where Jordan reported a number, I reproduced it;
> where the specs give a reference, I checked against it with a margin of error.

## Verdict

**SHIP: commit `66f8d9e` ("Apply approved hint reasons and cap API fallback at 4.5s") passes.**

- I found no blockers and no wrong blackjack rules. The engine, strategy table, count, payouts and simulator statistics all check out.
- The original first-draft app code (`9844bed`, unchanged through `e59dec4`) **failed one US-9 criterion**: a hung card API took
  **10.56 s** to fall back, and US-9 allows 5 s. That was Jordan's known issue, and I confirmed it (B1).
- `66f8d9e` fixes it (`timeoutMs` 5000 → 2000). It holds exactly the working-tree edits I re-verified (same three files, same
  86+/31− diff): **4.56 s** fallback in the browser, all unit tests and all browser checks pass. Ship `66f8d9e` or later; don't ship
  anything earlier.

### What "the build under test" means (please read)
Other sessions edited the repository while I was testing. Details:
- **Statistics** (20:24–20:28 UTC) and the **first browser pass** (20:29–20:31) ran on the committed first-draft app code.
- At 20:33 someone else made uncommitted edits to `site/js/engine/strategy.js` (Vic's approved hint reasons; playing
  decisions untouched, the diff starts at line 170), `site/js/cards/api-card-source.js` (timeout) and `Docs/architecture.md`.
  I **reran every unit test and both browser scripts on that working tree**: all pass (numbers below). Those edits
  were then committed by another session as `66f8d9e`, so "working tree" in the tables below = `66f8d9e`.
- My two new test files were committed by another session's commits (`2154236 WIP: QA and correctness review in progress`,
  `e59dec4 Correct expected-results references…`). **I did not commit anything**, as briefed. I mention it so nobody is surprised.
- Vic updated `Docs/blackjack/expected-results.md` (#4–#8, #10–#12, #15) during my run. I judged against the **updated**
  bands and show the old ones where they matter.

## 1. Unit tests

| Run | Command | Result |
|---|---|---|
| Jordan's suite, before my additions | `npm test` | **103 / 103 pass** |
| Full suite with my two files, committed app code | `npm test` | **126 pass, 0 fail, 1 todo** (127 tests) |
| Full suite on the current working tree (after the 20:33 edits) | `npm test` | **126 pass, 0 fail, 1 todo** |
| My files alone | `node --test tests/qa-strategy-independent.test.js tests/qa-engine-gaps.test.js` | **23 pass, 0 fail, 1 todo** |

The todo is deliberate. It records that the H17 strategy overlay (`strategy-chart.md` §6a) isn't implemented, which matches
the first-draft scope (architecture §10). See note N3.

### Review of Jordan's tests against my must-have list and US-1…US-12
Jordan's suite already covers every row of my must-have table: totals (A,9 · A,9,A · A,A,9 · A,6,10 · K,Q,2 · A,A,A,A), naturals,
S17/H17, legal actions, all 15 settlement rows, Hi-Lo tags and TC, the shoe, and Vic's worked examples A–H. That's good work.
The gaps I filled are in **new files only** (no app code touched):

`tests/qa-strategy-independent.test.js` (10 tests): see section 2.

`tests/qa-engine-gaps.test.js` (14 tests):
- Hole card counted at the peek (dealer blackjack) and on a player natural; hole card stays uncounted through a split.
- Dealer soft hand turning hard keeps drawing (A,5 + K → hit again); multi-card soft 17 (A,2,4) stands on S17 and hits on H17;
  the dealer can't over-draw; `settleRound` refuses while the dealer must draw.
- No legal actions outside PLAYER_TURN; actions after the round throw.
- K,Q split, then A on a split K = 21 (not blackjack), auto-finished, pays 1:1.
- **4-hand cap inside a real round**: at the cap, basic strategy plays 8,8 as hard 16 (hit vs 10).
- US-3: after a split uses the spare bankroll, the split hand can't double, and the strategy falls back D → H.
- Split aces: an ace on an ace gives soft 12, finished, with no re-split or hit offered.
- **Simulator bookkeeping audit (Vic E3 + E9)**: for 30,000 Hi-Lo rounds, my own independent card tally matches the
  simulator's running count, floored TC, ramp bet, round net and reshuffle timing on every round.
- Vic E8 Martingale ruin: bankroll 10, losses −1, −2, −4 → bankroll 3, next bet 8 → session ruined, new session at bet 1.

**Remaining test gap (minor):** the new `HINT_REASONS` / `reasonKey` code (working tree, 20:33) has no unit tests yet. An ad-hoc check
I ran: all 2,000 two-card hint texts (100 hands × 10 up cards × 2 legality sets) end in one of Vic's 17 approved reasons, and all
17 reasons are reachable. Whether each cell gets the *right* reason is Vic's review.

## 2. Strategy-table verification (`strategy-table-verification`)

Method: I typed Vic's **Markdown** tables (`strategy-chart.md` §2–4) in by hand, used my own hand-total function, and called the
app's public `basicStrategy`. I imported none of the app's tables and didn't reuse Jordan's Markdown parser.

| Check | Cases | Mismatches |
|---|---|---|
| My transcription: 18 hard + 10 soft + 10 pair rows = 380 cells; every non-P pair cell equals its total's cell | 380 | 0 |
| Every hard cell, **every two-card non-pair composition**, dealer 2–A including J/Q/K, all actions legal | 780 | **0** |
| Every soft cell A,2–A,9 (both card orders) | 208 | **0** |
| Every pair cell incl. mixed 10-values (J,Q · K,10) | 169 | **0** |
| Fallback: pairs when split isn't legal (4 hands / bankroll short), with and without double | 260 | **0** |
| Fallback: D → H and Ds → S on 3+ card hard and soft hands (incl. A,A,x; A+A+9 = soft 21; A,6,10 = hard 17) | 4,433 | **0** |
| Fallback: two-card hands where double isn't legal | 169 | **0** |
| Hint action equals `basicStrategy` for every two-card hand × up card × legality set | 3,900 | **0** |
| **In-play fuzz**: every decision in 50,000 simulated rounds (splits, re-splits, DAS, 3+ cards) vs my oracle | > 50,000 | **0** |
| Browser: hint action vs my oracle at every live decision (seed 42) | 59 | **0** |

Mismatch table: **empty. PASS.** H17 isn't a supported strategy variant in the first draft; see N3.

## 3. Statistical validation (`statistical-validation`, `expected-results.md`)

Method: I wrote my own runner. It recomputes EV, SD and the ratio-estimator margin from each round's returned net and bet, instead of
reading `summary()`. In every run my figures and the app's `summary()` agree to the 4th decimal. Margins are 95% (1.96 × SD ÷ √N).
Seeds 777, 31337, 4242 and 99 are ones Jordan didn't use.

| # | Check | N | Seed | Result (95%) | Reference band | Verdict |
|---|---|---|---|---|---|---|
| 1 | Basic + flat, EV per initial unit | 10M | **777** | **−0.403% ± 0.072%** (SD 1.154) | −0.48% to −0.34% | PASS |
| 1 | Basic + flat | 10M | **31337** | **−0.435% ± 0.072%** (SD 1.155) | −0.48% to −0.34% | PASS |
| 1 | Basic + flat (Jordan's claim) | 10M | 2026 | −0.456% ± 0.072% (reproduced exactly) | −0.48% to −0.34% | PASS |
| 1 | Basic + flat (Jordan's claim) | 1M | 12345 | −0.466% ± 0.226% (reproduced exactly) | −0.48% to −0.34% | PASS |
| 1 | Basic + flat | 1M | 777 | −0.615% ± 0.226% | −0.48% to −0.34% | PASS (overlaps) |
| 2 | SD per round | 10M | 777 / 31337 / 2026 | 1.154 / 1.155 / 1.154 | 1.12–1.18 | PASS |
| 3 | Mimic the dealer | 1M | 12345 | −5.60% ± 0.19% (matches Jordan's −5.60%) | −6.0% to −5.0% | PASS |
| 3 | Mimic the dealer | 1M | **777** | −5.89% ± 0.19% | −6.0% to −5.0% | PASS |
| 3 | Mimic the dealer | 10M | **4242** | **−5.61% ± 0.06%** | −6.0% to −5.0% | PASS |
| 4 | Hi-Lo ramp, EV per round | 10M | **777** | **+0.436 ± 0.143 units / 100 rounds** | +0.25 to +0.80 (was +0.30 to +1.20) | PASS |
| 5 | Hi-Lo ramp, EV per initial unit | 10M | **777** | **+0.298% ± 0.097%** | +0.15% to +0.55% (was +0.20 to +0.75) | PASS |
| 6 | Hi-Lo vs flat, same seed, paired per round | 1M | **777** / 12345 | **+0.69 ± 0.33** / +0.64 ± 0.33 per 100 (paired SD 1.68) | > 0, interval excludes 0 | PASS |
| 6b | … paired per initial unit (report only) | 1M | 777 / 12345 | +0.66% ± 0.21% / +0.58% ± 0.21% | ≈ +0.75% | consistent |
| 7 | Hi-Lo average initial bet | 10M | 777 | 1.462 | 1.40–1.55 (was 1.45–1.80) | PASS |
| 8 | Rounds bet at floored TC ≥ +2 | 10M | 777 | **14.86%** | 14.0–16.5% (**was 16–24%: failed**) | PASS (new band) |
| 9 | Martingale vs flat, paired, per initial unit | 1M | **777** / 12345 | **+0.27% ± 0.81%** / −0.62% ± 0.80% | interval must include 0 | PASS ("No proven difference") |
| 10–12 | Martingale avg bet / table-max hits / sessions ruined | 1M | 777 | 5.18 / 1.21 per 1,000 / 228 of 1,101 (20.7%) | ≈5.3 / ≈1.3 / ≈15–35% (report only) | consistent |
| 13 | Player blackjack frequency | 10M | 777 / 31337 / 2026 | 4.751% / 4.742% / 4.744% (± 0.013%) | 4.73–4.77% | PASS |
| 14 | Both blackjack | 10M | 777 | 0.219% | 0.20–0.24% | PASS |
| 15 | Round win / push / loss | 10M | 777 | 43.37% / 8.77% / 47.86% | 43.4 / 8.6 / 48.0 ± 1 pt (old 42.4/8.5/49.1 would fail losses) | PASS (new band) |
| E1 | Same seed twice → identical | 2 × 200k (compare) | **99** | `isDeepStrictEqual` = true; seed 100 differs | identical | PASS |
| E2 | Flat vs Martingale vs Hi-Lo, `startingBankroll: Infinity`: `r_i = net_i / bet_i` | 1M | **4242** | **0 mismatches** in 1,000,000 rounds; mean r identical (−0.174%); identical blackjack and win counts | identical | PASS |
| — | Page (Web Worker) vs Node, same settings | 20k | 12345 | identical (−0.87% ± 1.60%, −1.49% ± 2.12%) | identical | PASS |

**Check #8, independent root cause.** Under the old band, #8 failed. Before I'd call that a bug, I audited the simulator's count and TC
against my own tally (unit test above): they match exactly. Then I measured both conventions on 1M rounds (seed 555): floored
TC ≥ +2 = **14.79%**, rounded-to-nearest TC ≥ +2 = **19.77%**; the mean bet with rounding would be 1.61. Vic's old 20% / 1.63 came
from a rounded-TC table, while our spec (and the code) floors. Vic reached the same conclusion in parallel and corrected
`expected-results.md`. **The code was right; no app bug.**

**In plain terms:** basic strategy loses about 0.4–0.45 cents per dollar bet. Three different 10M-hand runs all land there, each
±0.07%. Mimicking the dealer loses about 5.6%, roughly 13 times worse. Betting more when the count is high really does help
(+0.6 units per 100 hands, and the margin excludes zero). Martingale doesn't change the edge at all; it only bets bigger.

**Speed (US-10):** Node runs 10M rounds of one technique in about 18–22 s. In Chromium, the default 1M + 1M comparison finishes in
**3.4 s** (limit 60 s), progress updates come at most 263 ms apart (limit 2 s), and Cancel on a 10M run responds in 32 ms.

## 4. Browser testing (`browser-testing`)

Commands: `python3 -m http.server 8000 -d site` in the background (stopped afterwards); scripts at
`<scratchpad>/browser/play.cjs`, `api.cjs`, `banner.cjs`, `broke.cjs`, `sim1m.cjs`. The container can't reach `deckofcardsapi.com`,
so card images fall back to text cards, as expected. **The real live API was not exercised.** I exercised the API code path in the
browser with a **mocked** Deck of Cards API (Playwright `route`) instead.

Main pass `?source=local&seed=42`: 45 rounds, through the first cut card. On the committed code: **141 checks, 0 failed**.
On the current working tree: **141 checks, 0 failed**.

| # | Checklist item | Result |
|---|---|---|
| 1 | Page loads: bankroll 1,000.00, bet 10, 312 cards, "Cards: local shoe (seed 42)", banner "Using local cards (?source=local).", count 0 / 0.0 / 6.0 | PASS |
| 1 | Bet 2000, 0 or 2.5 → Deal disabled with an explanation (US-5) | PASS |
| 2 | Deal: 2 + 2 cards, hole card face down, dealer shows "showing X", 308 left, 10 on the table, Deal disabled | PASS |
| 3 | Buttons equal the legal actions at **every** decision (Split off without a pair, Double off after a hit, split hand) | PASS |
| 4 | Hit to bust: "Bust", dealer draws nothing; Stand: hole card up, dealer to 17+; bankroll change matched the visible cards **every** round | PASS |
| — | Double (US-3): one card, bet 20.00, "doubled", hand finished | PASS |
| — | Split (US-4): two hands, active one highlighted, second hand "Waiting for a card" (casino order) | PASS |
| 5 | Hint: action plus a reason; action matched my oracle at all 59 decisions | PASS |
| 6 | Count panel: RC and TC equal my tally of the visible cards at every step (hole excluded until shown); Hide/Show count | PASS |
| 8 | Cut card: "Cut card reached: shoe reshuffled, count reset to 0.", only between rounds | PASS |
| 7 | Simulator: defaults (1,000,000 hands, seed 12345, A basic+flat, B basic+Hi-Lo); 9,999 hands disables Run; 20,000-hand run shows EV ± margin and a verdict; same run twice identical; no card-API requests | PASS |
| 7 | 1M default run in the page: A −0.47% ± 0.23%, verdict "B is better … 0.58% (± 0.21%)"; vs Martingale "No proven difference" (US-11 sanity checks) | PASS |
| 9 | 375 px: page width 375 = viewport at load, after a deal and with sim results (results table scrolls inside its own box) | PASS |
| 10 | Console: 0 JavaScript errors. The only console error is the blocked card-back image (`ERR_TUNNEL_CONNECTION_FAILED`), from the container's network. With the mocked API and images: 0 console errors | PASS |
| US-5 | 5-chip blackjack pays 7.50; out of chips → message + "Reset bankroll" → 1,000.00 | PASS |

Card-API path (mocked API, and no `?source` flag):

| Check | Committed code | Working tree |
|---|---|---|
| US-1: one create request `new/shuffle/?deck_count=6`; 312 shown; **one** `draw/?count=4` per deal on the same deck; hole card `back.png`, others the API image URLs | PASS | PASS |
| US-8: at the cut card, `qadeck1/shuffle/` (same deck, no new deck); message; 308 after the next deal | PASS | PASS |
| US-9: unreachable API (real container network) → banner "Card API unavailable: using local cards." | PASS (0.99 s) | PASS |
| US-9: `success:false` with HTTP 200 → fallback | PASS (0.08 s) | PASS |
| US-9: **hung API → fallback within 5 s** | **FAIL (10.56 s)** | **PASS (4.56 s)** |
| US-9: `?source=local` sends no requests to `deckofcardsapi.com/api/` | PASS | PASS |

Screenshots: `<scratchpad>/browser/*.png` (load, deal, bust, stand, hint, double, split, cut card, sim 20k, mobile play, mobile sim, fallback,
mocked-API deal, out of chips, sim 1M).

## 5. Bugs and findings

### Blocker
None.

### Major
**B1. Hung card API takes 10.56 s to fall back; US-9 allows 5 s.** _(Jordan's known issue, confirmed. FIXED in `66f8d9e`, verified.)_
- File: `site/js/cards/api-card-source.js` (`timeoutMs = 5000` + 500 ms wait + one 5 s retry).
- Repro: serve the site; in Playwright, `context.route('https://deckofcardsapi.com/api/**', () => {})` (never answer); open `/`;
  time until `#message` contains "Card API unavailable". Committed code: 10.56 s. Working tree (`timeoutMs = 2000`): 4.56 s.
- Why it matters: for 10 seconds the owner sees "Shuffling…" with nothing clickable and assumes the page is broken.
- Status: **fixed in `66f8d9e`** (with the matching architecture §5.4 note); re-verified at 4.56 s.

### Minor
**M1. The source banner vanishes after the first deal.** US-9 says the app "shows a banner", but the text is in `#message`, and `onDeal`
clears it (`message = ''`).
- File: `site/js/main.js` (`onDeal`).
- Repro: open `/?source=local&seed=42` → `#message` = "Using local cards (?source=local)." → click Deal → `#message` = "" (the fallback
  banner behaves the same way).
- Why it matters only a little: the header (`#source-status`) still says "Cards: local shoe (seed 42)", so the owner can always see
  the source. Fix if Priya wants a persistent banner.

**M2. Spec conflict on money format, not a code bug.** US-5 says "one decimal place when needed" (7.5); architecture §7 says 2 decimals,
and the page shows "992.50" / "1,000.00". Priya and Sam should pick one. File: `site/js/ui/table-view.js` (`formatChips`).

**M3. New hint-reason code has no unit tests** (`HINT_REASONS`, `reasonKey` in the working tree's `strategy.js`). The ad-hoc check passed
(section 1). Suggest Jordan add a test that maps each chart cell to its reason key from `Docs/blackjack/hint-reasons.md`.

**M4. Doc inconsistency:** architecture §7 says `#sim-seed` defaults to 42; the page uses 12345 as US-10 requires. Update the architecture doc.

### Notes (not bugs)
- **N1.** Expected-results #7/#8 (and #4–#6, #10–#12, #15): the old references were wrong, the code was right. Vic has corrected them; my
  floor-vs-round measurement independently confirms the root cause.
- **N2.** Mid-round API failure continues on a fresh local shoe instead of refunding (orchestrator accepted it for the first draft). Not retested.
- **N3.** `makeRules({ dealerHitsSoft17: true })` is accepted and the dealer then hits soft 17, but `basicStrategy` still plays the S17 chart
  (11 vs A hits instead of doubling). The UI has no rules screen, so the owner can't reach this. It's out of scope per architecture §10.
  Recorded as a `todo` test so it shows up when H17 is added.
- **N4.** Mimic-the-dealer at 10M (−5.61% ± 0.06%) is inside Vic's band but doesn't contain his −5.48% point estimate. The band already
  allows for an unstated rule set, so this is a pass. Worth a footnote if Vic tightens the band.

## 6. Files
- New tests: `tests/qa-strategy-independent.test.js`, `tests/qa-engine-gaps.test.js` (both already in commits made by another session).
- This report: `Docs/qa/qa-report-first-draft.md`.
- No app code modified by QA.

## Follow-up (orchestrator, 2026-12-01)
M1–M4 fixed by Jordan after this report: persistent `#source-notice` (M1; US-9 checks should now read
`#source-notice`, not `#message`), US-5 updated to two decimals (M2), `tests/hint-reasons.test.js` added
with 63 tests (M3), architecture seed default corrected (M4). Re-verified: `npm test` 190 tests,
189 pass, 0 fail, 1 todo; browser smoke at 375px shows the notice after Deal with 0 page errors.
