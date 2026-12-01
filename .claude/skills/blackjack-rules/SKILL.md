---
name: blackjack-rules
description: "The complete rules of casino blackjack as implemented in the Blackjack Strategy Lab, covering card values, soft and hard hands, dealing, naturals, dealer play, hit/stand/double/split/surrender/insurance, and payouts. Use whenever specifying, building, testing or explaining game logic."
---

# Blackjack rules (lab defaults; house-rule switches are in `house-rule-variants`)

## Card values
- 2–10 are worth face value; J, Q, K = 10; Ace = 11 or 1.
- Deck of Cards API `value` strings: `"ACE"`, `"2"`–`"10"`, `"JACK"`, `"QUEEN"`, `"KING"`.

## Hand totals
- Sum with aces as 11; while the total is over 21 and an ace still counts 11, count it as 1 instead.
- **Soft** hand: an ace still counts as 11 (A,6 = soft 17). **Hard**: no ace, or all aces count 1.
- **Bust**: total over 21. **Blackjack (natural)**: exactly two cards totalling 21 (A + a 10-value card)
  on an original hand. 21 reached after a split is **not** a blackjack.

## Round flow
1. Player bets. 2. Deal: player, dealer up card, player, dealer hole card (face down).
3. **Peek** (US style): if the dealer's up card is an A or a 10-value card, the dealer checks for blackjack.
   If the dealer has blackjack, the round ends at once: the player loses the bet unless the player also has
   blackjack (a push). Insurance is offered before the peek when the up card is an Ace.
4. Player blackjack (dealer none) pays **3:2** immediately.
5. Player acts on each hand until standing, busting, doubling or surrendering.
6. Dealer reveals the hole card and draws until 17+ (stands on soft 17 under S17; hits soft 17 under H17).
   The dealer doesn't draw if every player hand busted or surrendered.
7. Settle: higher total wins 1:1; equal totals push (bet returned); player bust always loses, even if the dealer busts later.

## Player actions
- **Hit**: take a card. **Stand**: take no more cards.
- **Double**: on the first two cards only (default), double the bet, take exactly one card, then stand.
- **Split**: two cards of equal *rank value* (10-value cards are equal: K,Q may split under lab default).
  Each card becomes a hand with an equal bet and receives a second card. Defaults: re-split up to 4 hands;
  double after split (DAS) allowed; **split aces get one card each** and can't be re-hit; A + 10 after a split = 21, not blackjack.
- **Surrender** (late): forfeit half the bet on the first two cards, after the dealer peeks. Off by default for the POC.
- **Insurance**: when the dealer shows an Ace, a side bet of up to half the bet that pays 2:1 if the dealer has blackjack.
  Basic strategy: never take it (counters take it at true count +3 or higher).

## Decision priority for strategy lookups
Surrender (if allowed) → Split (if a pair) → Double (if allowed) → Hit/Stand.
