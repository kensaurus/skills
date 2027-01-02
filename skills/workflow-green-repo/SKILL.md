---
name: workflow-green-repo
description: >
  Drive a repository to a green baseline — typecheck, lint, tests, and build
  passing from a clean checkout — when fixing is authorized. Use when "make
  the repo green", "get CI passing", or "fix all the failing tests".
license: MIT
---

# Green repo

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below.

Being asked for a green repo is permission to fix failures that were there before. It is
not permission to change what the product does, or to clean up what does not fail.

## Checks on the way

1. **All the gates, from the repo itself:** scripts, CI files, AGENTS.md. Run each once
   first and keep the list of failures. Green already: say so and change nothing.
2. **Is the test right, or the code?** Read the docs, the history and the callers before
   you decide. Say which it was.
3. **The cause, once.** Several failures often have one cause; one failure can hide the
   next. Run everything again after each fix.
4. **Nothing silenced:** no test removed, skipped or loosened, no `@ts-ignore`, no
   `eslint-disable`, no snapshot updated without saying why its change is right.
5. **What no test covers.** The same mistake a few lines on, or in the same commit? Look
   at what changed when it broke (`git log -p`).
6. **Flaky or needs something you lack:** name it with the reason. Do not fake it.
7. **From zero at the end:** every gate, after the last edit.

More than about ten failures, or several packages: keep the list in
`.cursor/green-repo-state.md`, one `- [ ]` line each, and do not commit it.

## The answer

Green or not, with the commands and their results. Then each cause in one line: what was
wrong, what you changed. Then what the gates do not prove, if that matters. Leave out the
checks above and other findings, unless one is serious: one line.

## Worked example

> 3 tests failed for one reason: the clock in the tests ran in UTC, the code in local
> time. Fixed in the test helper. `npm test`: 212 pass, in three time zones.

## Self-critique

- The last full run is later than the last edit
- No test says less than it did
