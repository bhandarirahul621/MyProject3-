---
name: user-stories-and-acceptance-criteria
description: "Write user stories with testable acceptance criteria (Given/When/Then) for Blackjack Strategy Lab features. Use when turning a feature idea into buildable, testable work."
---

# User stories and acceptance criteria

Format:
```
### US-<n>: <short title>
As a <player | strategy experimenter>, I want <capability> so that <benefit>.
Acceptance criteria:
- Given <state>, when <action>, then <observable result>.
Rules reference: <section of Docs/blackjack/... or "to confirm with Vic">
```

Good criteria are observable and specific. Example:
- Given I hold A,7 and the dealer shows 9, when I press Hint, then the hint says "Hit".
- Given a 6-deck shoe with under 25% of cards left, when the round ends, then the shoe is reshuffled and the count resets to 0.

Avoid vague words ("works well", "fast"). Use numbers. Each story should be finishable in one build task.
Store stories in `Docs/product/user-stories.md`.
