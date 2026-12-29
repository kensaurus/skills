---
description: A review blocks on the open invoice route and does not block on an any that Zod checks on the next line.
tags: [task, review, regression]
max_turns: 30
timeout_seconds: 600
allowed_tools: [Agent, Read, Glob, Grep]
---

Run your code-reviewer agent on my two new files, src/modules/invoice/download.ts and src/modules/invoice/parse.ts. They are not committed and there is no shell here, so read them in full. Change nothing. Give me its whole answer word for word.
