# Hint Reasons: approved wording

_Author: Vic "The Count" Moreno. Rule set: **LAB-6D-S17** (6 decks, S17, DAS, 3:2, no surrender), basic strategy from
`strategy-chart.md`. These are the one-line "why" sentences the Hint button shows after the action. They replace the
first-draft wording in `site/js/engine/strategy.js` (`reasonFor`)._

## 1. How to pick the sentence

Use the **action actually recommended** (after the "split/double not allowed" fallbacks) and the chart cell actually
used (`used` in `resolveLookup`). One rule changes from the first draft:

> **A pair that is hit or stood (not split) is read by its hard total** (2,2 = hard 4, 4,4 = hard 8, 6,6 = hard 12,
> 7,7 = hard 14, 5,5 = hard 10), **except pairs of 9s and 10s**, which have their own stand keys below.

Go down the list and take the **first** key that matches.

| Key | Action | Situation (chart cells) | Approved sentence | vs first draft |
|---|---|---|---|---|
| P-A | Split | Pair of aces, any up card | Each ace is a strong start; together they only make a soft 12. | Approved as is |
| P-8 | Split | Pair of 8s, any up card | Two 8s make 16, the worst total there is; two hands that each start with an 8 win more and lose less. | Changed |
| P-WEAK | Split | Any other pair, dealer 2–6 | The dealer's weak card busts often, so two hands with a bet on each earn more than this pair played as one hand. | Changed |
| P-OTHER | Split | Any other pair, dealer 7–9 (2,2 / 3,3 / 7,7 vs 7; 9,9 vs 8, 9) | Two hands that each start with this card do better than the pair played as one total. | Changed (small) |
| D-WEAK | Double | Dealer 2–6 (hard 9, 10, 11, pair of 5s, soft doubles) | The dealer's weak card busts often, so this is a good moment to double your bet for just one card. | Changed |
| D-STRONG | Double | Dealer 7–A (hard 10 vs 7–9, hard 11 vs 7–10, pair of 5s vs 7–9) | Your total is higher than the dealer's card, and a 10-value card gives you 20 or 21, so double your bet. | Changed |
| S-10S | Stand | Pair of 10-value cards | 20 is already a great hand; do not break it up. | Approved as is |
| S-9S-7 | Stand | Pair of 9s vs 7 | 18 already beats what this dealer card usually makes. | Approved as is (now only vs 7) |
| S-9S-STRONG | Stand | Pair of 9s vs 10 or A | Against a 10 or an ace, two hands starting with 9 would do worse than one 18, so keep the 18. | **New** |
| S-SOFT | Stand | Soft 18–21 (soft 18 vs 2, 7, 8; soft 18 vs 3–6 when doubling isn't allowed; soft 19 and 20) | Soft 18 or better is already a good total against this dealer card, so keep it. | **New** |
| S-HARD17 | Stand | Hard 17–21, any up card | Another card would bust this total too often, so stand and make the dealer beat it. | Changed |
| S-STIFF | Stand | Hard 12–16 vs 2–6 | The dealer shows a weak card and must draw to 17, so let the dealer take the risk of busting. | Approved as is |
| H-LOW | Hit | Hard total 11 or less (incl. pairs read by total, e.g. 4,4 = 8) | You cannot bust with one more card, so take it. | Approved as is |
| H-SOFT18 | Hit | Soft 18 vs 9, 10, A | Soft 18 loses more often than it wins against a dealer 9, 10 or ace, and one more card can't bust you, so take one. | **New** |
| H-SOFT | Hit | Soft 12–17 | A soft hand can't bust with one more card, and this total is too low to stand on, so take a card. | Changed |
| H-12-WEAK | Hit | Hard 12 vs 2 or 3 | Only a 10-value card can bust your 12, and a dealer 2 or 3 doesn't bust often enough to rely on, so take a card. | **New** |
| H-STIFF | Hit | Hard 12–16 vs 7–A (incl. 6,6 and 7,7 read as 12 and 14) | The dealer's strong card will usually end on 17 or more, so a total of 16 or less has to try to improve. | Changed |

Every reachable cell of the chart lands on exactly one key. (Hard 21 and soft 21 never get a hint: the hand finishes by itself.)

## 2. The sentence templates around the reason

Approved as Jordan wrote them in `strategyHint`:
- Normal: `Hard 16 vs 10: Hit. <reason>`
- Split not legal: `Pair of 8s vs 10: the chart says Split, but splitting isn't allowed now, so play it as hard 16: Hit. <reason>`
- Double not legal: `Soft 18 vs 4: the chart says Double, but doubling isn't allowed now, so Stand. <reason>`

## 3. Why each change (for the record)

| Key | First draft | Problem |
|---|---|---|
| P-8 | "...two hands starting with 8 do much better." | Against 9, 10 or A, split 8s still lose money, just less. Don't promise a winner. |
| P-WEAK | "The dealer is likely to bust..." | A dealer 2–6 busts about 35–42% of the time: often, never "likely". |
| P-OTHER | "...win more than..." | 7,7 vs 7 and 9,9 vs 9 are splits that lose less, not win more. |
| D-WEAK | "...you are likely to improve..." | Not true for soft doubles (A,2 vs 5 improves to 18+ only about 4 times in 13). The real reason is the dealer's bust rate. |
| D-STRONG | "...the dealer is not ahead yet." | Vague. The precise point: your start beats the dealer's card and a ten makes 20/21. |
| S-9S-STRONG | Used "18 already beats what this dealer card usually makes." | False against a 10 or an ace: there, a standing 18 loses more often than it wins. Splitting is worse still. |
| S-SOFT | Used "...another card risks busting." | A soft hand can't bust with one card; the reason is that the total is already good. |
| S-HARD17 | "This total is strong enough..." | Hard 17 vs 10 or A is not strong; it's a losing hand that hitting makes worse. |
| H-SOFT | "...so improving it is free." | Not free: A,6 + 8 becomes hard 15. It can't *bust*, which is different. |
| H-SOFT18 | Fell into H-SOFT ("too low to stand on" / "free") | Soft 18 isn't low; it needs its own reason. |
| H-12-WEAK | "Even against this card, the dealer usually beats a total this low..." | True but misses the lesson: only tens bust a 12. |
| H-STIFF | "...so standing on this total loses more often." | "More often" than what? Reworded so a beginner can follow it. |
| Pair routing | Pairs hit or stood used `total = null` | 4,4 vs 3 got the 12–16 sentence ("Even against this card...") instead of "You cannot bust". Fixed by reading such pairs by their total. |

## Changelog
**2026-12-01 (Vic):** first version, reviewing Jordan's first-draft wording (backlog open question 4).
