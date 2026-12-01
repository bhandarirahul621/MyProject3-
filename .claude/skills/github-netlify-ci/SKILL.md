---
name: github-netlify-ci
description: "Connect the GitHub repository to Netlify for automatic deploys (production from main, deploy previews for pull requests and branches). Use when setting up or troubleshooting continuous deployment."
---

# GitHub → Netlify continuous deployment

- Link the site to the GitHub repo (Netlify UI: Site configuration → Build & deploy → Link repository,
  or via the Netlify MCP project tools). Production branch: `main`. Build command: empty. Publish directory: `site`.
- Pull requests automatically get **deploy previews** (a unique URL per PR) to share before merging.
- Branch deploys: optional, for long-running branches.
- If the owner wants tests to run before deploys, add a GitHub Actions workflow running `node --test tests/`
  on pushes and PRs. Netlify still deploys on its own, so a failing check means "don't merge".
- Troubleshooting: check the deploy log in Netlify. The common causes are a wrong publish dir, a case-sensitive
  filename mismatch (Linux servers), and module paths missing `.js`.
- Explain each concept to the owner simply: a deploy preview is a "test copy" of the site for one change.
