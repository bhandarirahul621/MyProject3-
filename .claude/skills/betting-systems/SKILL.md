---
name: betting-systems
description: "Progressive and flat betting systems (Martingale, Paroli, D'Alembert, Fibonacci, 1-3-2-6, flat, count-based ramps), how to specify them for simulation, and why non-count systems can't change the expected value. Use when adding or explaining betting strategies in the Blackjack Strategy Lab."
---

# Betting systems

## Key truth (teach this)
Every hand has the same negative expected value per unit bet when you play basic strategy without counting.
Changing bet sizes based on *past results* rearranges *when* you win and lose, but the average loss per
unit wagered stays the same. Only information about the *remaining cards* (counting) changes the odds.
Progressive systems trade many small wins for rare huge losses, limited by the table maximum and the bankroll.

## Specifications (base unit = 1)
| System | Rule |
|---|---|
| Flat | Always bet 1 |
| Martingale | After a loss, double the bet; after a win, return to 1 |
| Reverse Martingale / Paroli | After a win, double (cap at 3 wins in a row, then reset); after a loss, return to 1 |
| D'Alembert | Loss: +1 unit; win: −1 unit (minimum 1) |
| Fibonacci | Loss: move one step forward in 1,1,2,3,5,8...; win: move back two steps |
| 1-3-2-6 | Bet 1, 3, 2, 6 on consecutive wins; reset after a loss or after completing 6 |
| Hi-Lo ramp | Bet by true count (see `card-counting-systems`) |
Edge cases to specify: pushes (bet unchanged), doubles and splits (count the hand's net result as a win
or loss), table limits (default min 1, max 500 units) and bankroll ruin (stop when the bankroll < the next bet).

## Metrics to report in simulations
Expected value per unit wagered (should be about the same for every non-count system), total won or lost,
largest drawdown, risk of ruin for a given bankroll, and the distribution of session outcomes.
