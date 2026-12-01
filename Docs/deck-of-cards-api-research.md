# Deck of Cards API: Research Notes for a Blackjack Strategy Lab

> **Purpose:** background research before building a blackjack game that can be used to
> try out different blackjack techniques (basic strategy, card counting, betting systems).
> No code has been written yet. This document explains what the API can and cannot do,
> and what that means for the game's design.
>
> **Researched:** 2026-12-01
> **Sources:** the official docs at <https://deckofcardsapi.com/> and the API's open-source
> server code at <https://github.com/crobertsbmw/deckofcards> (`deck/views.py`, `deck/models.py`,
> `deck/urls.py`). Where the code shows behaviour the docs leave out, this is marked **(from source)**.

---

## 1. The big picture (read this first)

Think of the API as a **card dealer standing in another room**. You can't see the deck, so
you shout instructions through the door ("shuffle 6 decks!", "give me 2 cards!") and the dealer
shouts back what happened, written as JSON.

- The dealer remembers your deck using a **`deck_id`**, a 12-character name like `3p40paa87x90`.
  Every later request has to include that id, or the dealer won't know which deck you mean.
- The dealer **only handles cards**. It does not know blackjack rules: it won't add up a hand,
  decide who won, or know that a King is worth 10. **All game logic is your job.**
- It is **free, needs no sign-up or API key**, and works straight from browser JavaScript
  (every response includes `Access-Control-Allow-Origin: *`, so CORS is not a problem) **(from source)**.

**Key words, simplified:**

| Term | Plain meaning |
|---|---|
| API | A website made for programs instead of people. You visit a URL and get data back. |
| Endpoint | One specific URL that does one job, e.g. "draw cards". |
| JSON | The text format the data comes back in: `{ "key": value }` pairs. |
| GET parameter | Options added to the end of a URL after `?`, e.g. `?count=2`. |
| Shoe | In casinos, the box holding several decks shuffled together. Blackjack usually uses 6. |
| Pile | A named group of cards you create in the API (e.g. `player`, `dealer`, `discard`). |

---

## 2. Base URL and card format

```
https://deckofcardsapi.com/api/deck/
```

### Card codes
Each card is a 2-character code: **value + suit**.

- **Values:** `A` (ace), `2`–`9`, **`0` (ten, not "10")**, `J`, `Q`, `K`
- **Suits:** `S` spades, `D` diamonds, `C` clubs, `H` hearts
- **Jokers** (optional): `X1`, `X2`. Not needed for blackjack.

Examples: `AS` = Ace of Spades, `0H` = Ten of Hearts, `KD` = King of Diamonds.

### A card object as returned by the API
```json
{
  "code": "KH",
  "image": "https://deckofcardsapi.com/static/img/KH.png",
  "images": {
    "svg": "https://deckofcardsapi.com/static/img/KH.svg",
    "png": "https://deckofcardsapi.com/static/img/KH.png"
  },
  "value": "KING",
  "suit": "HEARTS"
}
```

The `value` field is a **string**, and the possible strings are **(from source)**:
`"ACE"`, `"2"` … `"9"`, `"10"`, `"JACK"`, `"QUEEN"`, `"KING"`.

The images are free to use: a PNG and an SVG for every card, plus a card back at
`https://deckofcardsapi.com/static/img/back.png` (handy for the dealer's face-down "hole card").
One quirk **(from source)**: the Ace of Diamonds image is `aceDiamonds.png`, not `AD.png`.
Always use the `image` URL the API gives you rather than building it yourself.

---

## 3. Every endpoint

All endpoints accept GET (just paste them in a browser) or POST.
Replace `<<deck_id>>` with your real id and `<<pile_name>>` with any name you choose.

### 3.1 Create a shuffled deck/shoe (you'll use this)
```
GET /api/deck/new/shuffle/?deck_count=6
```
```json
{ "success": true, "deck_id": "3p40paa87x90", "shuffled": true, "remaining": 312 }
```
- `deck_count`: 1 to **20** (from source). 6 is standard for blackjack.
- Optional `jokers_enabled=true` adds two jokers per deck.
- Optional `cards=AS,2S,KS,...` builds a **partial deck** containing only those cards (see §6, useful for testing).

### 3.2 Create an unshuffled deck
```
GET /api/deck/new/
```
The cards come in order: A♠ to K♠, then diamonds, clubs, hearts. Useful only for testing.

### 3.3 Draw cards (you'll use this)
```
GET /api/deck/<<deck_id>>/draw/?count=2
```
```json
{
  "success": true,
  "deck_id": "kxozasf3edqu",
  "cards": [ { "code": "6H", "value": "6", "suit": "HEARTS", "image": "..." },
             { "code": "5S", "value": "5", "suit": "SPADES", "image": "..." } ],
  "remaining": 50
}
```
- Default `count` is 1.
- **Shortcut:** use `new` instead of a deck id (`/api/deck/new/draw/?count=2`) to create a
  shuffled deck and draw from it in one request. It also accepts `deck_count`.
- ⚠️ **Gotcha (from source):** if you ask for more cards than are left, you get
  `"success": false` and an `"error"` message, **but the API still hands over whatever
  cards were left and empties the deck.** Your code must check `remaining` before drawing.

### 3.4 Reshuffle (you'll use this between shoes)
```
GET /api/deck/<<deck_id>>/shuffle/
GET /api/deck/<<deck_id>>/shuffle/?remaining=true
```
- **Without** `remaining=true`: **(from source)** this is a full reset. Every card,
  including ones already dealt and any in piles, goes back, and all piles are deleted.
  You get a fresh, full, shuffled shoe with the same `deck_count`. This is exactly what
  a casino does when the cut card comes out.
- **With** `remaining=true`: only the cards still undealt are shuffled. Dealt cards and piles are left alone.

### 3.5 Check a deck's status: undocumented **(from source)**
```
GET /api/deck/<<deck_id>>/
```
```json
{ "success": true, "deck_id": "3p40paa87x90", "remaining": 260, "shuffled": true }
```
Handy for checking that a saved `deck_id` is still alive.

### 3.6 Return drawn cards to the deck
```
GET /api/deck/<<deck_id>>/return/
GET /api/deck/<<deck_id>>/return/?cards=AS,2S
```
Puts dealt cards back at the **bottom** of the deck (not shuffled in).

### 3.7 Piles: add, list, shuffle, draw, return
```
GET /api/deck/<<deck_id>>/pile/<<pile_name>>/add/?cards=AS,2S
GET /api/deck/<<deck_id>>/pile/<<pile_name>>/list/
GET /api/deck/<<deck_id>>/pile/list/                       (undocumented: lists ALL piles with their cards)
GET /api/deck/<<deck_id>>/pile/<<pile_name>>/shuffle/
GET /api/deck/<<deck_id>>/pile/<<pile_name>>/draw/?count=2  (also /draw/bottom/, /draw/random/, or ?cards=AS)
GET /api/deck/<<deck_id>>/pile/<<pile_name>>/return/
```
Piles are created the first time you add a card to them. Sounds perfect for `player`,
`dealer`, and `discard` hands, **but read the warning in §4.1 first.**

### 3.8 Error responses
Errors still return JSON with `"success": false` and an `"error"` string, for example:

| Situation | HTTP status | `error` text |
|---|---|---|
| Unknown or expired `deck_id` | 404 | `Deck ID does not exist.` |
| `deck_count` > 20 or < 1 | 200 (!) | `The max number of Decks is 20.` / `The min number of Decks is 1.` |
| Drawing more than remain | 200 (!) | `Not enough cards remaining to draw N additional` |
| Pile doesn't exist (on return) | 404 | `The pile, X does not exist.` |

Lesson: **always check `success` in the JSON**, not just the HTTP status code.

---

## 4. Limits and gotchas that matter for blackjack

### 4.1 Piles do NOT work with multi-deck shoes ⚠️
The docs say piles "will not work with multiple decks", and the source code shows why.
In a 6-deck shoe there are six `AS` cards. When you add `AS` to a pile, the server checks
"is `AS` still in the undealt stack?" Since the other five copies are, it **silently
refuses** the card. Your pile ends up missing cards and you get no error.

**Design consequence:** for a realistic 6-deck game, **track the player's and dealer's hands
in your own code** (a plain list/array), and use the API only to shuffle and draw.
This is simpler anyway.

### 4.2 No "cut card" / penetration support
Real casinos put a plastic cut card about 75% of the way into the shoe and reshuffle when
it appears. This matters a lot for card counting. The API doesn't have this, but you can
fake it easily: a 6-deck shoe has 312 cards; when `remaining` drops below, say, 78 (25%),
finish the round and call `/shuffle/`.

### 4.3 Decks expire
A deck with no activity for **two weeks** is deleted. Don't save a `deck_id` forever.
If you get `Deck ID does not exist.`, just create a new shoe.

### 4.4 Rate limits
No rate limit is published in the docs or the source code, but it's a free hobby service run
by one person. Be polite:
- Draw several cards per request when you can (`count=4` for the opening deal) instead of 4 separate requests.
- Don't create a new deck for every hand; reuse one shoe until it needs reshuffling.
- Card images are static files; the browser will cache them for you.

### 4.5 It only deals cards
No hand values, no blackjack rules, no betting, no "who won". All of that is our code.

---

## 5. Turning API cards into blackjack values

This is the first piece of real logic the game will need. Here it is as a table:

| API `value` | Blackjack points |
|---|---|
| `"2"`–`"10"` | the number itself |
| `"JACK"`, `"QUEEN"`, `"KING"` | 10 |
| `"ACE"` | 11, **or** 1 if 11 would make the hand go over 21 |

**How to score a hand with aces (the "soft hand" idea):**
1. Count every ace as 11 and add everything up.
2. While the total is over 21 **and** there's still an ace being counted as 11, change that ace to 1 (subtract 10).
3. If an ace is still being counted as 11 at the end, the hand is **"soft"** (e.g. A+6 = "soft 17").
   Soft vs. hard totals matter a lot for basic strategy.

Example: A + 9 + A → 11 + 9 + 11 = 31 → too high, drop one ace → 21 (soft, one ace still 11).

---

## 6. How this fits a "blackjack technique lab"

Since the goal is to **experiment with techniques**, here's what each common technique needs
from the card source, and whether the API can provide it:

| Technique | What it needs | API OK? |
|---|---|---|
| **Basic strategy** (the mathematically best hit/stand/double/split chart) | Player hand + dealer's up card | ✅ Yes |
| **Hi-Lo card counting** (2–6 = +1, 7–9 = 0, 10–A = −1; "true count" = running count ÷ decks left) | Every card seen, plus how many cards remain | ✅ Yes. Each draw shows the card and `remaining` gives decks left (`remaining / 52`) |
| **Bet spreading** (bet more when the count is high) | The count, plus your own bankroll tracking | ✅ Yes, bankroll is our code |
| **Testing specific situations** (e.g. "what if I always get A-A?") | A rigged deck | ✅ Yes, using the partial-deck `cards=` option |
| **Simulating thousands of hands** to see which technique *actually* wins long-term | Very fast dealing | ⚠️ **Not a good fit** (see below) |

### The important trade-off: playing vs. simulating
Each API call is a trip over the internet, taking roughly a tenth of a second or more.
- **Playing by hand** (you click Hit/Stand): a few calls per hand is fine. The API is great here and gives us free card images.
- **Testing a strategy statistically** (e.g. "play 100,000 hands with basic strategy, then 100,000 with Hi-Lo, and compare"): that would be hundreds of thousands of web requests. It would take hours and hammer a free service.

Testing techniques **needs** big numbers, because blackjack's edge is only around ±0.5–1%.
A strategy that "wins" over 50 hands might just be luck.

**Recommendation for when we build it:** write a small **card-source interface**
(something like `shuffle()` and `draw(n)`) with two interchangeable versions:
1. **API version:** uses Deck of Cards API, for the playable, visual game.
2. **Local version:** shuffles an array in our own code, for fast simulations.

The blackjack rules and strategy code then don't care which one they're using. That's a
common software design idea called *programming to an interface*: the game asks for
"a card source" without caring where the cards come from. We can still use the API's card
images in both modes.

---

## 7. A typical round, as API calls

```
1. Start of session:   GET /api/deck/new/shuffle/?deck_count=6          → save deck_id
2. Opening deal:       GET /api/deck/{id}/draw/?count=4                 → cards 1&3 to player, 2&4 to dealer
                                                                          (show dealer's 2nd card as back.png)
3. Player hits:        GET /api/deck/{id}/draw/?count=1                 (repeat as needed)
4. Dealer plays:       GET /api/deck/{id}/draw/?count=1                 (repeat until dealer has 17+)
5. After the round:    if remaining < cut-card threshold:
                           GET /api/deck/{id}/shuffle/                  → full fresh shoe; reset the running count to 0
```
Hands, totals, the count, bets and results all live in our own code (see §4.1).

---

## 8. Open questions to decide before building

1. **Platform:** browser web page (simplest; the API works from browser JS) or Python? (A Python script would make the simulation side easier.)
2. **House rules to support:** dealer hits or stands on soft 17? Blackjack pays 3:2 or 6:5? Double after split? Surrender? These change the best strategy, so they should be settings.
3. **Which techniques first?** Suggested order: basic strategy → Hi-Lo counting → betting systems (Martingale etc., useful for showing *why* they don't beat the house).

---

## 9. Note on how this research was verified

The research environment's network blocked direct calls to `deckofcardsapi.com`, so endpoints
were not called live from here. Instead, behaviour was confirmed by reading the official docs page
and the API's actual server source code on GitHub, which is where the undocumented endpoints, the
20-deck limit, the over-draw behaviour and the multi-deck pile bug come from. Before building, a
quick check in a browser address bar is worthwhile, e.g. paste
`https://deckofcardsapi.com/api/deck/new/draw/?count=2&deck_count=6`.
