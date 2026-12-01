# User stories: Blackjack Strategy Lab, first draft

_Owner: Priya Shah. Last updated: 2026-12-01. Scope: see `scope.md`. Order to build: see `backlog.md`._

**Roles:** *player* = the owner playing hands in the browser; *experimenter* = the owner comparing techniques.
**Rules reference:** the lab default rules (6D, S17, DAS, 3:2, no surrender, 75% penetration). The full
rules spec will live in `Docs/blackjack/house-rules.md` (Vic). Anything marked "to confirm with Vic" must
be checked by Vic before it's coded.
**Units:** bankroll and bets are in *chips*; simulator results are in *base units* (1 unit = the smallest bet).

---

### US-1: Deal a round with real API cards
As a player, I want each round dealt from a real 6-deck shoe with card pictures so that it feels like a casino table.

Acceptance criteria:
- Given the page loads with no URL flag, when it starts, then it makes one request to create a 6-deck shuffled shoe and the shoe panel shows **312 cards remaining**.
- Given a shoe exists, when I press **Deal**, then the app makes **one** draw request for 4 cards; cards 1 and 3 go to me, cards 2 and 4 to the dealer, and the remaining count drops by 4.
- Given the opening deal, then the dealer's second card shows the card back image and every other card shows the `image` URL the API returned.
- Given my cards are A and 6, then my total reads **"Soft 17"**; given 10 and 7, it reads **"17"**.
- Given a round is in progress, then **Deal** is disabled until the round ends.
- Given several rounds are played, then the same `deck_id` is reused (no new shoe per hand) until the cut card (US-8).

Rules reference: dealing order and soft totals, `Docs/deck-of-cards-api-research.md` §5 and §7.

### US-2: Hit and stand, then the dealer plays
As a player, I want to hit or stand and watch the dealer finish so that I can play a normal hand.

Acceptance criteria:
- Given my hand totals under 21, when I press **Hit**, then exactly 1 card is drawn and added to my hand and my total updates.
- Given I hit and my total goes over 21, then the hand shows **"Bust"**, I lose the bet, and the dealer does not draw.
- Given I hit to exactly 21, then the hand stands automatically.
- Given I press **Stand**, then the hole card is turned face up and the dealer draws until reaching 17 or more, **standing on soft 17** (e.g. dealer A,6 stands).
- Given the dealer busts and I have not, then I win.
- Given the round has ended, then Hit, Stand, Double and Split are all disabled and Deal is enabled.

Rules reference: dealer play (S17), to confirm with Vic.

### US-3: Double down
As a player, I want to double my bet for exactly one more card so that I can press my advantage on strong hands.

Acceptance criteria:
- Given I hold my first two cards (including the first two cards of a split hand) and my bankroll covers another equal bet, then **Double** is enabled.
- Given I press **Double** with a 10-chip bet, then 10 more chips are taken from the bankroll, exactly 1 card is drawn, and the hand stands automatically.
- Given I hold 3 or more cards, then Double is disabled.
- Given my bankroll is smaller than my current bet, then Double is disabled.

Rules reference: double on any two cards, double after split allowed, to confirm with Vic.

### US-4: Split pairs
As a player, I want to split a pair into two hands so that I can play pairs the way basic strategy says.

Acceptance criteria:
- Given my first two cards have the same rank (e.g. 8,8) and my bankroll covers another equal bet, then **Split** is enabled.
- Given I press **Split** on 8,8, then I get two hands, each starts with one 8 and receives one new card, and the hand being played is clearly highlighted.
- Given I finish the first split hand, then play moves to the next hand automatically; the dealer plays only after all my hands are finished.
- Given I split 8,8 and get 8 again, then I can split again, up to **4 hands** in total.
- Given I split aces, then each ace gets exactly **one** card, the hands stand automatically, and aces cannot be split again.
- Given a split ace receives a 10-value card, then that hand counts as **21, not blackjack**, and pays 1:1.
- Given the two cards are different 10-value cards (e.g. K,Q), then Split follows Vic's ruling (default: allowed, since they have equal value; to confirm with Vic).

Rules reference: re-split to 4 hands, no re-split aces, one card to split aces, to confirm with Vic.

### US-5: Bets, payouts and bankroll
As a player, I want a bankroll and correct payouts so that I can see how a session goes in chips.

Acceptance criteria:
- Given the page loads, then my bankroll is **1,000 chips** and the bet field shows **10**; bets must be whole numbers from **1 to 500**.
- Given I enter a bet larger than my bankroll, then Deal is disabled and a message explains why.
- Given I press Deal with a 10-chip bet, then 10 chips leave the bankroll immediately.
- Given I win a normal hand with a 10-chip bet, then the bankroll goes up by **10** compared with before the deal (stake back + 10).
- Given I get a blackjack (A + 10-value as my first two cards, no split) and the dealer does not, then I'm paid **3:2** (10-chip bet wins 15) and the round ends at once.
- Given both the dealer and I have blackjack, then it's a push and my stake is returned.
- Given the dealer's up card is an ace or 10-value, when the deal completes, then the dealer checks for blackjack before I act; if the dealer has blackjack, the hole card is shown and the round ends (no insurance offered in this draft).
- Given a push, then the bankroll is the same as before the deal.
- Given payouts can be half chips (e.g. a 5-chip blackjack wins 7.50), then the bankroll always shows **two decimal places** (e.g. 992.50, 1,000.00). (changed per QA M2: two decimals, matching architecture §7)
- Given my bankroll falls below 1 chip, then a **Reset bankroll** button restores 1,000 chips.
- Given each round ends, then a result line shows each hand's outcome (Win / Lose / Push / Blackjack / Bust) and the net chips for the round.

Rules reference: payouts 3:2, dealer peek (US hole card), to confirm with Vic.

### US-6: Basic-strategy hint with a reason
As a player, I want a hint that tells me the best play and why so that I learn basic strategy instead of memorising blindly.

Acceptance criteria:
- Given it's my turn, when I press **Hint**, then the hint shows one action (Hit, Stand, Double or Split) and a one-line reason naming the hand type, total and dealer up card, e.g. *"Soft 18 vs dealer 9: hit. Standing on 18 loses more often against a strong dealer card."*
- Given the example hands below with the lab default rules, when I press Hint, then the hint says:

  | My hand | Dealer up card | Hint |
  |---|---|---|
  | A,7 | 9 | Hit |
  | 10,6 | 10 | Hit |
  | 6,5 | 6 | Double |
  | 8,8 | 10 | Split |
  | 10,2 | 4 | Stand |
  | A,7 | 3 | Double |

- Given the chart says Double but I hold 3 or more cards, then the hint shows the fallback (Hit, or Stand for soft 18) and says doubling isn't allowed now.
- Given I'm playing a split hand, then the hint is for the highlighted hand only.
- Given it isn't my turn (no round, or dealer playing), then Hint is disabled.
- Given the strategy table in code, then it matches Vic's chart for 6D S17 DAS in **every** cell (Rita's strategy-table verification).

Rules reference: `basic-strategy-charts` (Vic); reason texts written or approved by Vic.

### US-7: Hi-Lo count panel
As a player, I want to see the Hi-Lo running count and true count so that I can learn card counting while I play.

Acceptance criteria:
- Given a fresh shoe, then the panel shows **Running count 0**, **True count 0.0**, **Decks remaining 6.0**.
- Given the visible cards so far are 2, 3, K, 7, 5, then the running count is **+2** (2–6 = +1, 7–9 = 0, 10–A = −1).
- Given the dealer's hole card is face down, then it is **not** counted; it is counted the moment it's turned up.
- Given a running count of +6 and 156 cards remaining, then decks remaining shows **3.0** and the true count shows **+2.0** (running count ÷ (cards remaining ÷ 52), one decimal).
- Given I press **Hide count**, then the numbers are hidden but still tracked; pressing **Show count** shows the current values.
- Given the shoe is reshuffled, then the running count resets to 0 (see US-8).

Rules reference: `card-counting-systems`, to confirm with Vic.

### US-8: Reshuffle at the cut card
As a player, I want the shoe reshuffled at the cut card like a real casino so that the count behaves realistically.

Acceptance criteria:
- Given fewer than **78** cards remain (75% penetration of 312) when a round ends, then before the next deal the app requests a full reshuffle of the same shoe, the remaining count returns to **312**, and a message says **"Cut card reached: shoe reshuffled"**.
- Given the reshuffle happens, then the running count and true count reset to **0**.
- Given the cut-card point is passed in the middle of a round, then the round finishes from the current shoe and the reshuffle waits until it ends (never mid-round).
- Given 78 or more cards remain, then no reshuffle happens.

Rules reference: penetration 75%; API full reshuffle, `Docs/deck-of-cards-api-research.md` §3.4.

### US-9: Local shoe fallback and `?source=local`
As a player, I want the game to keep working when the card API is down so that I can still play and practise.

Acceptance criteria:
- Given the API can't be reached (network error, no response within **5 seconds**, or `"success": false`) when the page creates the shoe, then the app switches to a local 6-deck shoe and shows a banner: **"Card API unavailable: using local cards."**
- Given the page URL has `?source=local`, then **no** requests are sent to `deckofcardsapi.com/api/`, the local shoe is used, and the banner says **"Using local cards (?source=local)."**
- Given the local shoe is in use, then every story US-1 to US-8 still passes (312 cards, same dealing order, hint, count, cut card).
- Given card images can't load, then each card is still readable as text (e.g. **"K♥"**, **"10♠"**).
- Given an API draw fails in the middle of a round, then that round is cancelled with all bets returned, the app switches to a fresh local shoe, the count resets to 0, and the banner appears. (Default; to confirm with Sam.)

Rules reference: `card-source-interface` (Sam).

### US-10: Set up a strategy comparison in the simulator
As an experimenter, I want to pick two strategies and run them over many hands so that I can test a technique with real statistics instead of a few lucky hands.

Acceptance criteria:
- Given I open the Simulator section, then I see two columns, **Strategy A** and **Strategy B**, each with:
  - Playing style: **Basic strategy** or **Mimic the dealer** (hit until 17 or more, never double or split, stand on soft 17).
  - Betting: **Flat** (1 unit), **Martingale** (double after a loss, back to 1 after a win, unchanged after a push, capped at the 500-unit table maximum), or **Hi-Lo bet ramp** (true count, rounded down: ≤ +1 → 1 unit, +2 → 2, +3 → 4, +4 → 6, ≥ +5 → 8).
- Given the defaults, then A = Basic strategy + Flat, B = Basic strategy + Hi-Lo bet ramp, hands = **1,000,000**, seed = **12345**.
- Given the hands field, then it accepts whole numbers from **10,000 to 10,000,000**; other values disable **Run** with a message.
- Given I press **Run**, then both strategies are played on the **same shuffled shoes** (same seed), using the lab default rules and the 75% cut card, with no requests to the card API.
- Given a run is in progress, then a progress indicator updates at least every 2 seconds, the rest of the page stays clickable, and a **Cancel** button stops the run within 2 seconds.
- Given 1,000,000 hands for each strategy on a typical laptop in Chrome, then the run finishes in under **60 seconds**.
- Given I run twice with the same settings and seed, then the results are **identical**.
- Given a double or split, then the hand's net result counts as one win, loss or push for the Martingale rule. (Default; to confirm with Vic.)

Rules reference: `betting-systems`, `card-counting-systems` (Vic); `simulation-runner` (Jordan).

### US-11: Read simulation results with a margin of error
As an experimenter, I want each result shown with its 95% margin and a plain verdict so that I know whether a difference is real or just luck.

Acceptance criteria:
- Given a run finishes, then for each strategy I see: hands played, seed, total units wagered, net units won or lost, **EV per hand** (% of 1 base unit) **± 95% margin**, **EV per unit wagered** (%) ± 95% margin, and the measured standard deviation per hand.
- Given the margin, then it is calculated as 1.96 × SD ÷ √N (or the paired/ratio method Sam and Rita document) and shown next to every EV, e.g. **"EV −0.43% ± 0.23%"**.
- Given A and B, then a **Comparison** line shows B − A (EV per unit wagered) ± 95% margin from the paired per-hand differences, and a verdict:
  - **"B is better"** if the whole interval is above 0, **"A is better"** if it's all below 0, otherwise **"No proven difference"**.
- Given any result, then a one-sentence plain-English summary is shown, e.g. *"Over 1,000,000 hands, Hi-Lo betting earned 0.6% more per unit bet than flat betting; this difference is real (95% confidence)."*
- Sanity checks, lab default rules, 1,000,000 hands, seed 12345 (reference values to confirm with Vic; if one fails, rerun with another seed, and failing twice means a likely bug):
  - Basic + Flat: EV interval overlaps **−0.40% to −0.45%**.
  - Mimic the dealer + Flat: EV interval overlaps **−5.0% to −6.0%**.
  - Basic + Flat vs Basic + Martingale: verdict on EV per unit wagered is **"No proven difference"**.
  - Basic + Flat vs Basic + Hi-Lo ramp: verdict is **"B is better"**.
  - Blackjacks are about **4.75%** of hands (shown as a stat).

Rules reference: `house-edge-math`, `statistical-validation`.

### US-12: Open the lab from Netlify
As the owner, I want the site to be plain static files so that I can deploy it to Netlify myself without a build step.

Acceptance criteria:
- Given the `site/` folder, then it contains `index.html` and everything it needs; there is no `package.json` build script required to run it.
- Given `site/` is served by any static file server (e.g. `npx serve site` or a Netlify manual deploy), when I open the page, then the browser console shows **0 errors** and US-1 works.
- Given the deployed page, then all file references are relative, so it works at the Netlify URL root.
- Given a deploy, then the owner gives an explicit "yes" before it goes to production (Max's deploy checklist).

Rules reference: `netlify-deploy`, `deploy-checklist` (Max).
