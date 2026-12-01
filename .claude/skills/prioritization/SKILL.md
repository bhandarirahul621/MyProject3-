---
name: prioritization
description: "Rank Blackjack Strategy Lab backlog items using MoSCoW plus value, effort and risk. Use when deciding what to build next or when the backlog changes."
---

# Prioritization

1. **MoSCoW** each item: Must (POC fails without it), Should, Could, Won't (this time).
2. Within each group, score **Value** (1–3), **Effort** (1–3) and **Risk** (1–3). Do high value, low
   effort first, and do *risky* Musts early so surprises surface early.
3. Respect dependencies: engine before UI, engine before simulator, rules spec before engine.

Default POC order: rules spec → card source → engine (+ tests) → playable UI → strategy hint →
Hi-Lo count → simulator → deploy.

Keep the ranked list in `Docs/product/backlog.md` with a one-line reason per item.
