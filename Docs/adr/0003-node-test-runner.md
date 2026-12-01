# ADR 0003: Node's built-in test runner, no test dependencies
Date: 2026-12-01 · Status: Accepted

## Context
The engine (hand totals, strategy, count, settlement) must be proven correct with unit tests, and QA must be
able to run them in the container without installing anything. The project has no build step (ADR 0001).

## Options considered
1. Jest or Vitest (pros: popular, nice output / cons: `node_modules`, config, ESM friction with Jest).
2. Node's built-in `node:test` with `node:assert/strict` (pros: ships with Node 18+, native ES modules, zero
   install / cons: plainer output, fewer helpers).
3. Tests in a browser page (pros: same runtime as users / cons: needs a browser to run, hard to automate).

## Decision
We will write tests as `tests/*.test.js` using `node:test` and `node:assert/strict`, importing from
`../site/js/...`. A root `package.json` contains `"type": "module"` and `"scripts": { "test": "node --test tests/*.test.js" }`.
Run with `npm test` (or `node --test tests/*.test.js`). Note: `node --test tests/` (a bare directory) **fails on
Node 22**, which this container runs (v22.23.5), so we use the glob form, which the shell expands on any Node 18+.

## Consequences
- Zero dependencies: `package.json` exists only for `"type": "module"` and the test script.
- Engine modules must stay free of DOM and `fetch` so Node can import them (enforced by the module map).
- Browser-level checks (Playwright) are a separate QA activity, not part of `npm test`.
