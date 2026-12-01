---
name: deck-of-cards-api
description: "How to use the Deck of Cards API (deckofcardsapi.com) correctly, covering endpoints, response shapes, card codes, and the traps found in its source code (multi-deck piles, over-draw, reshuffle reset, expiry). Use when writing or reviewing any code that calls the API."
---

# Deck of Cards API (summary; full research in `Docs/deck-of-cards-api-research.md`)

Base: `https://deckofcardsapi.com/api/deck/`. Free, no key, CORS allowed. GET or POST.

| Purpose | Request |
|---|---|
| New shuffled shoe | `new/shuffle/?deck_count=6` (1–20 decks) → `{success, deck_id, shuffled, remaining}` |
| Draw | `<id>/draw/?count=N` → `{success, deck_id, cards:[...], remaining}` |
| Full reset + reshuffle | `<id>/shuffle/` (all cards back, piles deleted) |
| Shuffle only undealt | `<id>/shuffle/?remaining=true` |
| Deck status | `<id>/` (undocumented) |
| Rigged / partial deck | `new/shuffle/?cards=AS,KD,...` (for testing scenarios) |
Card: `{ code:"KH", value:"KING", suit:"HEARTS", image:"...png", images:{svg,png} }`. Code uses `0` for ten.
Card back: `https://deckofcardsapi.com/static/img/back.png`.

## Traps
1. **Always check `success`**: some errors come back with HTTP 200.
2. **Over-draw** returns `success:false` *and still deals the leftover cards*, emptying the deck. Check `remaining` first.
3. **Piles don't work with more than 1 deck** (duplicate codes are silently dropped). Track hands in our own code.
4. **Expired deck** (unused for 2 weeks) → 404 `Deck ID does not exist.` Create a new shoe and reset the count.
5. **Be polite**: batch draws (`count=4` for the opening deal), reuse one shoe, never use the API for simulations.
