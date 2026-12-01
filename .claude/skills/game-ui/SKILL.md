---
name: game-ui
description: "UI design and DOM-rendering guidance for the playable Blackjack Strategy Lab page, covering table layout, card images, the face-down hole card, action buttons driven by legal actions, the hint, the count display, and accessibility. Use when building or changing site/js/ui or index.html."
---

# Game UI

## Layout (top to bottom)
1. Header: title, bankroll, current bet, shoe status ("212 cards left · reshuffle at 78").
2. Dealer area: cards (hole card shows `back.png` until revealed), and the total once revealed.
3. Player area: one row per hand (split hands side by side), the active hand highlighted, total shown as "soft 17" or "hard 15".
4. Controls: bet input + Deal; Hit / Stand / Double / Split (enabled only if in `legalActions`); Hint; Next round.
5. Info panel (toggle): Hi-Lo running count, true count, recommended bet; the last round's result.
6. Simulator tab: strategy A/B pickers, betting system, hands count (default 1,000,000), seed, Run button,
   progress bar, results table (EV ± margin, hands, total wagered, max drawdown).

## Rendering rules
- `render(state)` rebuilds the view from state; event handlers only dispatch actions. No game logic in the UI.
- Card images: use `card.image`, width ~80px, `alt="King of Hearts"`.
- Hint shows the action *and* the reason ("Hard 16 vs 10: hit. Standing loses more often.").
- Results use words + colour (never colour alone). Buttons have visible focus states; everything works by keyboard.
- Show a loading state while waiting for the API, and a friendly message on errors.
