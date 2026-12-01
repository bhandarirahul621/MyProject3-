---
name: vanilla-js-html-css
description: "Coding conventions for the Blackjack Strategy Lab, covering plain HTML, CSS and ES-module JavaScript with no framework or build step, written to be readable by a student. Use when writing or reviewing any front-end code."
---

# Vanilla JS / HTML / CSS conventions

- **ES modules**: `<script type="module" src="js/main.js">`; use `import`/`export` with relative paths that
  include `.js`. No bundler or npm runtime dependencies.
- `const` by default, `let` when reassigned, never `var`. Strict equality `===`.
- Small named functions (under ~30 lines), descriptive names (`handTotal`, not `ht`).
- **JSDoc** on exported functions (params, returns). Comments explain *why*.
- Engine functions are pure: no DOM, no `fetch`, no `Math.random` (randomness comes from the card source).
- Errors: throw `Error` with a clear message in the engine; catch and show a friendly message in the UI.
- HTML: semantic elements (`main`, `section`, `button`), `alt` text on card images, labels on inputs.
- CSS: one stylesheet, CSS custom properties for colours (`--felt-green`), flexbox/grid, mobile-friendly
  (works at 375px wide), and visible focus styles.
- Formatting: 2-space indent, semicolons, single quotes, trailing commas in multi-line literals.
- Local preview: `npx serve site` or `python3 -m http.server -d site 8000` (modules need http://, not file://).
