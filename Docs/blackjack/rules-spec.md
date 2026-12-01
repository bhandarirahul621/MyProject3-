# Rules Specification: round flow, settlement and edge cases

_Author: Vic "The Count" Moreno. Rule set: **LAB-6D-S17** (see `house-rules.md`) unless a line says otherwise.
The playable game and the simulator must follow this file identically._

## 1. Definitions

| Term | Exact definition |
|---|---|
| Card value | 2–10 = face value; J, Q, K = 10; A = 11 or 1. |
| 10-value card | 10, J, Q or K. For strategy and pairs they are all "10". |
| Hand total | Add all cards with every ace as 11; while total > 21 and an ace still counts 11, make one such ace count 1. |
| Soft hand | At least one ace still counts 11 after the step above (A,6 = soft 17; A,6,10 = hard 17). |
| Hard hand | Not soft. |
| Bust | Total > 21. |
| **Blackjack (natural)** | Exactly **two cards**, one Ace and one 10-value card, forming the **original** hand (not from a split). Dealer blackjack: the dealer's first two cards are A + 10-value. |
| Pair | A two-card hand whose cards have **equal value** (8,8; A,A; K,Q; 10,J). |
| Unit | The round's initial bet. All results below are in units of a hand's starting bet. |

21 reached any other way (three or more cards, or two cards after a split, e.g. A,K on a split ace) is **"21", not blackjack**: it pays 1:1 and pushes against a dealer 21.

## 2. Round flow (state order)

```
BETTING → DEAL → PEEK → (player natural?) → PLAYER_TURN → DEALER_TURN → SETTLEMENT → CUT-CARD CHECK → BETTING
```

1. **BETTING.** The player places the initial bet (game: chosen in the UI; simulator: from the betting system,
   computed from the running count and history *before* any card of this round is dealt).
2. **DEAL** in exactly this order, one card at a time from the top of the shoe:
   1. player card 1 (face up)
   2. dealer up card (face up)
   3. player card 2 (face up)
   4. dealer hole card (**face down**)

   The order matters: the game and the simulator must use the same order so a pre-arranged ("stacked") shoe gives
   the same round in both, and so seeded simulations are reproducible.
3. **PEEK** (US hole card). No insurance or even money is offered in the first draft.
   - Up card **A or 10-value**: the dealer checks the hole card.
     - Dealer has blackjack → reveal the hole card, go straight to SETTLEMENT. The player had no chance to
       double or split, so the player loses exactly the initial bet (−1), or pushes (0) with a natural of their own.
     - No blackjack → the hole card stays face down and **uncounted**; continue.
   - Up card **2–9**: no peek (the dealer can't have blackjack); continue.
4. **Player natural** (dealer has none): the player wins **+1.5** at once. The round goes to SETTLEMENT; the
   dealer turns over the hole card (for display and the count) and **draws nothing**.
5. **PLAYER_TURN.** The player plays each hand in order (hand 1 first, left to right) until it is finished
   (stood, busted, doubled, reached 21, or is a split ace). Legal actions are in section 3.
6. **DEALER_TURN.** The dealer reveals the hole card (it is now counted).
   - If **every** player hand busted, the dealer **draws nothing**.
   - Otherwise the dealer draws one card at a time while: total < 17, **or** (total = 17 and soft and
     `dealerHitsSoft17` is true). Under LAB-6D-S17 the dealer stands on **all** 17s, including A,6.
   - The dealer has no choices: no doubling, splitting or surrender.
7. **SETTLEMENT.** Each hand is settled separately with its own bet (table in section 4).
8. **CUT-CARD CHECK.** If `remaining < cutCardRemaining` (78 for LAB-6D-S17), shuffle a fresh full shoe
   (all 312 cards) and reset the running count to 0 before the next BETTING.

### When the dealer does **not** draw (complete list)
| Situation | Hole card | Dealer draws? |
|---|---|---|
| Dealer has blackjack (found at the peek) | Revealed | No |
| Player has blackjack (dealer doesn't) | Revealed at settlement | No |
| Every player hand busted | Revealed | No |
| Any player hand still standing (including a two-card 21 after a split) | Revealed | Yes, by the rule in step 6 |

The hole card is **always revealed by the end of every round**, so after each round the running count includes
every card dealt that round. (Later, with surrender: if every hand surrendered or busted, the dealer draws nothing either.)

## 3. Player actions and their legality

`legalActions(state)` returns a subset of `["hit","stand","double","split"]` for the **active** hand
(`"surrender"` is added only when `rules.surrender` is true; `"insurance"` doesn't exist in the first draft).

| Action | Legal when (all conditions) | Effect |
|---|---|---|
| **stand** | Hand not finished | Hand finished. |
| **hit** | Hand not finished; total < 21; not a split-ace hand (when `hitSplitAces` false) | Deal one card. Bust (> 21) or exactly 21 finishes the hand automatically. |
| **double** | Exactly 2 cards; total < 21; not split aces; if the hand came from a split, `das` is true; if `doubleAnyTwo` is false, the hand is hard 10 or 11; bankroll covers another bet equal to this hand's bet | Bet doubled, exactly one card dealt, hand finished (even if the total is low). |
| **split** | Exactly 2 cards of equal value; `hands.length < maxHands`; if the cards are aces and the hand itself came from splitting aces, `resplitAces` is true; bankroll covers another bet equal to this hand's bet | See section 5. |
| **surrender** _(later)_ | `rules.surrender`; the original two-card hand; no other action taken yet; after the peek | Hand finished, result −0.5. |

A hand that reaches **21** (soft or hard, any number of cards) is finished automatically; no actions are offered.
A player natural never reaches PLAYER_TURN.

## 4. Settlement table (net units per hand, `b` = that hand's starting bet before any double)

| # | Outcome for one hand | Net result |
|---|---|---|
| 1 | Player blackjack, dealer no blackjack | **+1.5 b** (`blackjackPays × b`) |
| 2 | Player blackjack, dealer blackjack | **0** (push) |
| 3 | Dealer blackjack, player no blackjack | **−1 b** (only the initial bet; doubling/splitting never happened) |
| 4 | Player busts (not doubled) | **−1 b**, even if the dealer later busts |
| 5 | Player busts after doubling | **−2 b** |
| 6 | Player beats dealer, or dealer busts (not doubled) | **+1 b** |
| 7 | Same as 6, doubled | **+2 b** |
| 8 | Equal totals (not doubled) | **0** |
| 9 | Equal totals, doubled | **0** |
| 10 | Dealer beats player (not doubled) | **−1 b** |
| 11 | Dealer beats player, doubled | **−2 b** |
| 12 | Two-card 21 after a split (e.g. A + K on a split ace) vs dealer 17–20 or bust | **+1 b** (not 1.5) |
| 13 | Two-card 21 after a split vs dealer 21 (3+ cards) | **0** |
| 14 | Player 21 (3+ cards) vs dealer 21 (3+ cards) | **0** |
| 15 | _(later)_ Surrender | **−0.5 b** |

Rules for combining:
- **Round net** = sum of every hand's net. Example: split 8s, hand 1 doubles and wins (+2), hand 2 loses (−1) → round net **+1**.
- **Initial bet** of a round = the bet placed in BETTING (1 hand, before splits or doubles).
- **Total wagered (action)** = sum of every hand's final stake (after doubles and splits).
- No rounding: a 5-unit natural pays 7.5. The UI shows money to 2 decimal places.
- Comparison: player total > dealer total wins; equal pushes; a busted player loses before the dealer's result matters.

### Result labels (for logs and statistics)
Per hand: `result ∈ {"blackjack","win","push","lose","surrender"}` plus booleans `doubled`, `busted`, `fromSplit`.
Per round: **win** if round net > 0, **loss** if < 0, **push** if = 0. Betting systems (Martingale) use these round labels.

## 5. Splitting: exact procedure and edge cases

1. The pair is separated into two hands. The new hand gets a bet equal to the original hand's bet and is inserted
   **directly after** the hand being split (so hand order stays left-to-right as dealt).
2. **Non-ace split (casino order):** deal one card to the first of the two hands immediately; the player plays that
   hand to completion. Only when play moves to the next hand does it receive its second card. Each hand is then
   played normally (hit, stand, double under DAS, re-split if legal).
3. **Ace split:** deal one card to the first ace hand, then one card to the second ace hand, immediately, in that
   order. Both hands are finished. No hit, no double. If an ace lands on a split ace, the hand is A,A = **soft 12**
   and stays that way (no re-split under LAB-6D-S17).
4. **Re-split:** a split hand whose two cards are again a pair may be split while `hands.length < 4`. At 4 hands,
   split is not legal; the strategy plays the hand by its total (e.g. 8,8 → hard 16).
5. **10-value pairs:** K,Q (any two 10-value cards) may be split. Basic strategy never does it, but the game allows it.
6. **DAS:** a split hand (not aces) may double on its first two cards.
7. A split hand's two-card 21 is **not** a blackjack (settlement rows 12–13).
8. Bust on one split hand doesn't end the round; the dealer still plays if any hand is standing.
9. Maximum cards in a round is far below the 78-card cut-card reserve, so the shoe can't run out mid-round under
   LAB-6D-S17. Still guard it: if `draw` ever finds the shoe empty, throw an error (it means a bug).

## 6. Counting hooks (details in `counting-and-betting.md`)
- A card is **seen** the moment it is dealt face up. The hole card is seen only when revealed (at the peek if the
  dealer has blackjack, otherwise at DEALER_TURN or settlement).
- Invariant for testing: after every completed round, running count = sum of Hi-Lo tags of **all** cards dealt
  since the last shuffle.

## 7. Worked examples (use as unit tests)

| # | Cards (in deal order: P1, Dup, P2, Dhole, then draws) | Play | Expected |
|---|---|---|---|
| A | P: A♠ ; D: 9♦ ; P: K♥ ; D: 7♣ | none | Player blackjack. Net **+1.5**. Dealer draws nothing; ends showing 16. |
| B | P: A♠ ; D: A♦ ; P: Q♥ ; D: J♣ | none | Both blackjack. Net **0**. No player turn. |
| C | P: 10♠ ; D: K♦ ; P: 9♥ ; D: A♣ | none | Peek finds dealer blackjack. Net **−1**. |
| D | P: 6♠ ; D: 10♦ ; P: 10♥ ; D: 7♣ ; draw 9♠ | hit → 25 | Bust, net **−1**. Dealer draws nothing (all hands busted). |
| E | P: 5♠ ; D: 6♦ ; P: 6♥ ; D: 10♣ ; draws 9♠ (player), 8♦ (dealer) | double | Player 20; dealer 16 → 24 busts. Net **+2**. |
| F | P: A♠ ; D: 6♦ ; P: 6♥ ; D: A♣ ; no draws | stand (a test of the dealer rule, not the basic-strategy play, which is double) | Dealer A,6 = soft 17 → **stands** (S17). 17 vs 17, net **0**. (With H17 the dealer would hit.) |
| G | P: A♠ ; D: 7♦ ; P: A♥ ; D: 10♣ ; draws K♠ (hand 1), 5♦ (hand 2) | split aces | Hand 1 = A,K = 21 (not blackjack), hand 2 = A,5 = soft 16, both finished. Dealer 17 stands. Net **+1 −1 = 0**. |
| H | P: 8♠ ; D: 6♦ ; P: 8♥ ; D: 10♣ ; draws in order 3♠, 10♦, 2♣, 9♠, 7♥ | split; hand 1 (8,3) double → 21; hand 2 (8,2) double → 19 | 3♠ goes to hand 1 **before** hand 2 gets a card (casino order). Dealer 16 draws 7♥ → 23 bust. Net **+2 +2 = +4**; total wagered 4 units on a 1-unit initial bet. |
