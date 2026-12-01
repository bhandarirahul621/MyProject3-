# Agent Team Design: Blackjack Strategy Lab POC

> How the team of AI agents is organised, why each role exists, and which skills each one has.
> Built with Claude Code subagents and skills (official docs:
> <https://code.claude.com/docs/en/sub-agents> and <https://code.claude.com/docs/en/skills>).

## 1. The POC we're building

> One web page on Netlify where you can (1) play blackjack against a dealer using Deck of Cards
> API cards, (2) see a basic-strategy hint and a Hi-Lo card count, and (3) press "Simulate" to
> compare two techniques over a large number of hands.

## 2. Shape of the team: hub and spokes

```
                           YOU (the owner)
                                │
                  ┌─────────────▼─────────────┐
                  │  Professor Ellis Grant     │  orchestrator: the only agent you talk to
                  └─────────────┬─────────────┘
   ┌───────────┬────────────┬───┴────────┬────────────┬─────────────┐
 Priya Shah  Vic Moreno   Sam Okafor   Jordan Lee   Rita Vance    Max Rivera
 product-    blackjack-   solution-    game-        qa-tester     netlify-
 owner       expert       architect    developer                  engineer
```

**Why a hub?** You get one conversation instead of seven. The professor breaks your request into
tasks, sends each to the right specialist, checks the results and reports back in plain language.
Specialists don't call each other; the hub routes everything. That keeps the flow easy to follow.

## 3. The roster

| Agent id | Persona | Personality in one line | Why the role exists |
|---|---|---|---|
| `orchestrator` | **Professor Ellis Grant** | Patient teacher; explains the *why* and checks you're following | Turns your requests into tasks and coordinates the team |
| `product-owner` | **Priya Shah** | Friendly but firm scope guardian: "What does done look like?" | Stops scope creep and defines finished |
| `blackjack-expert` | **Vic "The Count" Moreno** | Ex-pit boss turned maths nerd, sceptical of "systems" | Owns the truth about rules, strategy and odds |
| `solution-architect` | **Sam Okafor** | Calm minimalist: "simplest thing that works" | Designs the structure before code gets written |
| `game-developer` | **Jordan Lee** | Upbeat builder who writes readable, well-commented code | Builds the engine, UI and simulator |
| `qa-tester` | **Rita Vance** | "Trust, but verify." Polite, relentless, statistical | Proves it works, both the code and the maths |
| `netlify-engineer` | **Max Rivera** | Unflappable, checklist-driven ops engineer | Ships it to Netlify safely |

## 4. Skills by role

Skills are reusable know-how. Each agent **preloads** its own skills at startup (the `skills:`
field), and any agent can load another's skill when needed.

| Role | Skills |
|---|---|
| Orchestrator | `task-breakdown`, `delegation-routing`, `progress-tracking`, `status-reporting` |
| Product Owner | `poc-scoping`, `user-stories-and-acceptance-criteria`, `prioritization`, `success-metrics` |
| Blackjack Expert | `blackjack-rules`, `house-rule-variants`, `basic-strategy-charts`, `card-counting-systems`, `betting-systems`, `house-edge-math` |
| Solution Architect | `static-web-app-design`, `card-source-interface`, `deck-of-cards-api`, `state-modeling`, `architecture-decision-records` |
| Game Developer | `vanilla-js-html-css`, `fetch-and-async-js`, `blackjack-engine-implementation`, `game-ui`, `simulation-runner` (also preloads `blackjack-rules`, `card-source-interface`, `deck-of-cards-api`) |
| QA & Simulation Tester | `unit-testing`, `strategy-table-verification`, `statistical-validation`, `browser-testing` (also preloads `blackjack-rules`, `basic-strategy-charts`, `house-edge-math`) |
| Netlify Engineer | `netlify-deploy`, `deploy-checklist`, `github-netlify-ci` |

## 5. A correction from the first draft: simulation size

The first draft said "Simulate 10,000 hands." That's **too few**. Blackjack results swing by about
1.15 betting units per hand (that's the standard deviation). Over 10,000 hands the margin of error
is about ±2.3%, which is larger than the ~0.5% edges we want to measure. To measure a technique
to within ±0.5% you need roughly **200,000 hands**, and **1,000,000** is a comfortable default. A local
JavaScript simulation can deal that in seconds, which is another reason simulations must **not** use
the web API. Details are in the `statistical-validation` and `house-edge-math` skills.

## 6. How it's wired (files)

```
.claude/settings.json          → {"agent": "orchestrator"}: sessions start as the professor
.claude/agents/*.md            → 7 agent definitions (persona, tools, preloaded skills)
.claude/skills/<name>/SKILL.md → 31 skills
knowledge/<agent-id>/          → your per-agent knowledge folders (+ knowledge/shared/)
CLAUDE.md                      → team roster and ground rules every agent sees
Docs/project-status.md         → the professor's task board
```

- The orchestrator's `tools` include `Agent(product-owner, blackjack-expert, ...)`, an allowlist
  so it can only delegate to this team.
- Specialists can't spawn agents of their own (`Agent` is withheld), which keeps the chain of command clear.
- Advisory roles (product owner, blackjack expert, architect) only get reading and writing tools.
  The builders (developer, QA, Netlify) get the full toolset, including Netlify's tools.

## 7. Build order once you start
1. Priya confirms the POC scope with you.
2. Vic confirms the house rules (they decide the strategy chart).
3. Sam writes the architecture ADRs.
4. Jordan builds the engine, Rita tests it, then the UI, then the simulator.
5. Max deploys to Netlify after your explicit go-ahead.
