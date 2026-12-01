---
name: basic-strategy-charts
description: "The basic strategy chart (mathematically best play without counting) for 4–8 deck blackjack with S17 and DAS, plus H17 and no-DAS differences, in machine-checkable form. Use when building the hint feature, the simulator's basic-strategy player, or verifying strategy tables."
---

# Basic strategy: 4–8 decks, dealer stands on soft 17, DAS allowed

Legend: **H** hit · **S** stand · **D** double (hit if not allowed) · **Ds** double (stand if not allowed) ·
**P** split · **Rh** surrender (hit if not allowed) · columns are the dealer's up card.

## Hard totals
| Player | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| 5–8 | H | H | H | H | H | H | H | H | H | H |
| 9 | H | D | D | D | D | H | H | H | H | H |
| 10 | D | D | D | D | D | D | D | D | H | H |
| 11 | D | D | D | D | D | D | D | D | D | H |
| 12 | H | H | S | S | S | H | H | H | H | H |
| 13 | S | S | S | S | S | H | H | H | H | H |
| 14 | S | S | S | S | S | H | H | H | H | H |
| 15 | S | S | S | S | S | H | H | H | Rh | H |
| 16 | S | S | S | S | S | H | H | Rh | Rh | Rh |
| 17+ | S | S | S | S | S | S | S | S | S | S |

## Soft totals
| Player | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| A,2 | H | H | H | D | D | H | H | H | H | H |
| A,3 | H | H | H | D | D | H | H | H | H | H |
| A,4 | H | H | D | D | D | H | H | H | H | H |
| A,5 | H | H | D | D | D | H | H | H | H | H |
| A,6 | H | D | D | D | D | H | H | H | H | H |
| A,7 | S | Ds | Ds | Ds | Ds | S | S | H | H | H |
| A,8 | S | S | S | S | S | S | S | S | S | S |
| A,9 | S | S | S | S | S | S | S | S | S | S |
Soft hands with 3+ cards use the same row by total (e.g. A,2,4 = soft 17, so use the A,6 row; double becomes hit,
or stand for Ds, because you can't double on 3 cards).

## Pairs (DAS)
| Pair | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| 2,2 | P | P | P | P | P | P | H | H | H | H |
| 3,3 | P | P | P | P | P | P | H | H | H | H |
| 4,4 | H | H | H | P | P | H | H | H | H | H |
| 5,5 | D | D | D | D | D | D | D | D | H | H |
| 6,6 | P | P | P | P | P | H | H | H | H | H |
| 7,7 | P | P | P | P | P | P | H | H | H | H |
| 8,8 | P | P | P | P | P | P | P | P | P | P |
| 9,9 | P | P | P | P | P | S | P | P | S | S |
| 10,10 | S | S | S | S | S | S | S | S | S | S |
| A,A | P | P | P | P | P | P | P | P | P | P |

## Differences for other rules
- **H17**: 11 vs A → D; A,7 vs 2 → Ds; A,8 vs 6 → Ds; with surrender also 15 vs A → Rh, 17 vs A → Rs (surrender, else stand), 8,8 vs A → surrender if allowed, else P.
- **No DAS**: 2,2 and 3,3 → P only vs 4–7 (H vs 2–3); 4,4 → H always; 6,6 → P only vs 3–6.
- **No surrender** (the lab default): every Rh becomes H.

## Always
Never take insurance. Never split 5s or 10s. Always split aces and 8s.

Verify against a published source (e.g. Wizard of Odds "4-deck to 8-deck" strategy) when the owner's rules differ.
