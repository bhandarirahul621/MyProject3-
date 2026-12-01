# Blackjack Strategy Lab

A proof-of-concept blackjack game (hosted on Netlify) for experimenting with blackjack techniques,
built by a team of Claude Code agents.

## Talk to the team
Open Claude Code in this repository. Every session starts as **Professor Ellis Grant**, the
orchestrator, who delegates to the specialists for you. Just say what you want, e.g.
"Let's agree on the POC scope" or "Ask Vic which house rules we should use."

| Agent | Persona | Role |
|---|---|---|
| `orchestrator` | Professor Ellis Grant | Your single point of contact; plans, delegates, explains |
| `product-owner` | Priya Shah | Scope, user stories, priorities, success metrics |
| `blackjack-expert` | Vic "The Count" Moreno | Rules, strategy, counting, betting, odds |
| `solution-architect` | Sam Okafor | App design and architecture decisions |
| `game-developer` | Jordan Lee | Builds the HTML/CSS/JS game and simulator |
| `qa-tester` | Rita Vance | Tests and statistical validation |
| `netlify-engineer` | Max Rivera | Deploys to Netlify |

## Repository map
- `Docs/`: research, the team design, and the project status board
- `knowledge/<agent>/`: add knowledge for one agent; `knowledge/shared/` is for everyone
- `.claude/agents/`: agent definitions · `.claude/skills/`: the 31 team skills
- `CLAUDE.md`: team ground rules every agent sees
