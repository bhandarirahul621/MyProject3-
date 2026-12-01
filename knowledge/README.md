# Agent Knowledge Folders

Each agent has its own folder here. Drop files in (Markdown, text, CSV, PDFs, links), and that
agent reads them before it starts any task.

| Folder | Agent | Good things to add |
|---|---|---|
| `shared/` | **Everyone** | Project goals, your preferences, house rules you want to play by |
| `orchestrator/` | Professor Ellis Grant | How you like updates, working hours, how much detail you want |
| `product-owner/` | Priya Shah | Feature ideas, must-haves, things you explicitly don't want |
| `blackjack-expert/` | Vic "The Count" Moreno | Strategy charts, books/articles, counting systems you want to test |
| `solution-architect/` | Sam Okafor | Tech preferences, constraints, diagrams |
| `game-developer/` | Jordan Lee | Coding style, UI sketches, design inspiration |
| `qa-tester/` | Rita Vance | Bugs you've found, scenarios you want tested |
| `netlify-engineer/` | Max Rivera | Netlify site name, domain, account notes (**never** passwords or tokens) |

## Tips
- One topic per file, with a clear filename (e.g. `my-house-rules.md`).
- If a file replaces an old one, delete the old one so agents don't get mixed signals.
- **Never put secrets** (passwords, API tokens) here. These folders are committed to Git.
