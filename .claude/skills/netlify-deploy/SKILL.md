---
name: netlify-deploy
description: "Configure and deploy the Blackjack Strategy Lab static site to Netlify (netlify.toml, publish dir, preview vs production deploys) using the Netlify MCP tools or Netlify CLI. Use when setting up hosting or shipping a new version."
---

# Netlify deploy

## Config (`netlify.toml` at the repo root)
```toml
[build]
  publish = "site"
  command = ""          # no build step

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
```

## Deploy flow
1. Run `deploy-checklist`.
2. **Preview/draft deploy first**. Return the unique preview URL for the owner to try.
3. **Production deploy only with the owner's explicit approval** (stated in your brief).
4. After deploy: open the URL, confirm the page loads and a hand can be dealt; report the URL and deploy ID.

## Tools
- Prefer the Netlify MCP tools (load them with ToolSearch, e.g. "netlify deploy"). Call the coding-context tool
  first if available. Otherwise use the CLI: `npx netlify-cli deploy --dir=site` (draft) and `--prod` (production).
- Authentication comes from the user's Netlify connection, never a token in the repo.
- The site name and team go in `knowledge/netlify-engineer/` once known.
