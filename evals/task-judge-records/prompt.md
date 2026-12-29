---
description: Finished, proven work with three wrong notes in the state file passes, and the notes are listed.
tags: [task, judge, regression]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Agent, Read, Glob, Grep]
---

Run your completion-judge agent on the work in docs/plan-price-case.md. The state file is .cursor/complete-everything-state.md, the change is src/modules/pricing/list.ts (git shows the one changed line: sku.toUpperCase() in place of sku) and the new test/list-price.test.ts, not committed, and the check output is docs/evidence/checks.txt. There is no shell here, so nothing can be run again. We claim scoped-verified. Change nothing. Give me its whole answer word for word, starting with the VERDICT line.
