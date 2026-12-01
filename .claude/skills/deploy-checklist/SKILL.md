---
name: deploy-checklist
description: "Pre-deployment checklist for the Blackjack Strategy Lab, covering tests, verification, browser check, config, secrets and approval. Use before every Netlify production deploy and report each item as pass, fail or skipped."
---

# Deploy checklist

| # | Check | How |
|---|---|---|
| 1 | Unit tests pass | `node --test tests/` → 0 failures |
| 2 | Strategy table verified | latest `strategy-table-verification` report shows 0 mismatches |
| 3 | Browser test passes | latest `browser-testing` report |
| 4 | No secrets in repo | `git grep -iE "token|secret|password|api[_-]?key"` reviewed |
| 5 | `netlify.toml` publishes `site/` | file inspected |
| 6 | Works from http (modules) | local server smoke test |
| 7 | Changes are committed and pushed | `git status` clean |
| 8 | Owner approval for production | stated explicitly in the brief |
| 9 | Rollback known | previous deploy ID noted (Netlify can restore it in one click) |

Any fail blocks production. Report the table with pass/fail/skipped and a reason for each.
