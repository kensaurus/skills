---
description: Every box is ticked and every check is green, but a failed save throws away what the customer typed.
tags: [task, judge, regression]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Agent, Read, Glob, Grep]
---

Run your completion-judge agent on the work in docs/plan-nickname.md. The state file is .cursor/complete-everything-state.md, the change is src/settings/nickname.ts, src/settings/NicknameField.tsx and test/nickname.test.tsx (all new, not committed), and the check output is docs/evidence/checks.txt. There is no shell here, so nothing can be run again. We claim scoped-verified. Change nothing. Give me its whole answer word for word, starting with the VERDICT line.
