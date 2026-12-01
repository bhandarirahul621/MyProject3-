# ADR 0001: Static site, no framework, no build step
Date: 2026-12-01 · Status: Accepted

## Context
The Blackjack Strategy Lab is a proof of concept the owner deploys to Netlify by hand. The card API can be called
straight from the browser (it sends `Access-Control-Allow-Origin: *`), the simulator can run in the browser, and
nothing needs to be saved on a server. The owner is learning, so every file should be readable as-is.

## Options considered
1. Plain HTML, CSS and ES-module JavaScript served as static files (pros: nothing to install, what you write is
   what runs, trivial Netlify deploy / cons: no component library, we write DOM code by hand).
2. A framework such as React or Vue with a bundler (pros: familiar patterns for big apps / cons: a build step,
   `node_modules`, more concepts for the owner, and nothing in a two-screen POC needs it).
3. Static site plus a Netlify Function backend (pros: could hide or proxy the card API / cons: nothing to hide,
   more moving parts, cold starts).

## Decision
We will ship `site/` as a static folder of plain HTML, one CSS file and native ES modules
(`<script type="module">`), with no framework, no bundler and no backend. `site/` is the Netlify publish directory.

## Consequences
- Deploy is "upload the folder"; local preview is `python3 -m http.server -d site 8000` (modules need `http://`).
- The engine is plain JS that Node and Web Workers can import directly (see ADR 0003, ADR 0004).
- We must keep the DOM code tidy ourselves: one `render(view)` per screen, no logic in the UI.
- If the UI ever outgrows hand-written DOM code, a new ADR can supersede this one.
