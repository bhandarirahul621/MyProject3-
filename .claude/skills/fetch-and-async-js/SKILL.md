---
name: fetch-and-async-js
description: "Patterns for calling the Deck of Cards API from browser JavaScript with fetch, async/await, timeouts, JSON success checks, retries and expired-deck recovery. Use when writing network code in the Blackjack Strategy Lab."
---

# Fetch and async JavaScript

```js
const BASE = 'https://deckofcardsapi.com/api/deck';

/** Call the API, enforce a timeout, and treat `success:false` as an error. */
async function apiGet(path, { timeoutMs = 8000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}/${path}`, { signal: controller.signal });
    const data = await res.json();
    if (!data.success) {
      const err = new Error(data.error || `API error (HTTP ${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}
```

Rules:
- `await` every call; never fire draws in parallel for the same deck (card order matters).
- Check `remaining` before drawing more than are left (over-draw empties the deck).
- 404 "Deck ID does not exist." → create a new shoe, reset the count, and tell the user the shoe was replaced.
- Network failure → one retry after ~1s, then show a friendly error with a "Try again" button.
- Disable action buttons while a request is in flight so double-clicks can't double-draw.
- Opening deal = one request (`count=4`), then hand the cards out in dealing order.
