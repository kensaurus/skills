---
name: docs-adr
description: >
  Create and maintain lightweight Architecture Decision Records as
  agent-readable decision memory: what was decided, why, and what was
  rejected. Use when "record this decision", "set up ADRs", or "the agent
  keeps suggesting Y again".
license: MIT
effort: high
---

# Decision records

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below.

**First look for records the repo has** (`docs/adr`, `docs/decisions`, `adr/`). Follow
their folder, numbering, headings and length exactly. None: `docs/adr/0001-<slug>.md`
with Context, Decision, Rejected, Consequences.

## Checks on the record

1. **One decision.** Two decisions are two records.
2. **The reason is the user's.** Write what they told you and what the code shows. Do not
   invent a date, a number, a discussion or a reason. Missing and important: ask, or
   write that it is not known.
3. **What was rejected, and why**, in a form that stops the next person from proposing it
   again.
4. **An honest price.** At least one thing that gets worse or harder because of it.
5. **True in the code?** Look. If the code does something else, say so.
6. **When to think again:** the fact that would change the decision, if there is one.
7. **Short.** Half a page. A stranger understands it in a year, without this chat.

An accepted record is not edited: a new one replaces it and says so in both. An index
file is updated if the repo has one, not created.

## The answer

The path and the decision in one sentence, and anything you had to leave open. Change no
other file.

## Worked example

> **Rejected:** SQLite. The workshops back up by copying one file by hand, and a database
> file copied while it is being written can be broken.

## Self-critique

- Every fact is from the user or the code
- It looks like the records beside it
