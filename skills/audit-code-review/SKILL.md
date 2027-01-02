---
name: audit-code-review
description: >
  Review a PR or diff for correctness, security, and maintainability. Use for
  a pull request, a named change set, or "review my changes". Repo-wide
  anti-patterns → audit-code-quality. Bulk transforms → audit-codemod-safety.
license: MIT
effort: high
---

# Code review

**Degree of freedom: HIGH.** Review the way you would without this skill, with
the whole diff and the full text of every changed file. Then run the checks
below and add what they turn up. Change nothing.

## Checks that reviews miss

1. **Does it do what it says?** Follow one real call from the entry point to the
   stored or shown result. Look for a value that is never saved, never reached,
   or has another type on the other side (`"7"` and `7`).
2. **The repo's own rules.** Read AGENTS.md, CLAUDE.md, CONTRIBUTING and
   `docs/adr` or `docs/decisions` if they exist. A change that breaks one is a
   finding, and so is text there that the change makes false.
3. **Who may do this?** For a new route or action: signed in, allowed for this
   record, and checked before the work, not only in the screen.
4. **Twice, and at the same time.** What happens when a save, payment or confirm
   runs two times, or two people do it at once?
5. **The lists that must know.** New stored data belongs in export, backup, delete
   my data and cache clearing. Search for where an older sibling is listed.
6. **Side effects of the convenient part.** A reset, a default or a catch that also
   wipes something: a fee, a history entry, an error someone needs.
7. **Already there?** Search for a function that does the same.
8. **Inputs at the edge:** missing, empty, zero, negative, text instead of a number,
   a record that does not exist.

Run the repo's own tests, lint and type check if you can, and report new failures
only. Leave the tree as you found it.

## What counts

Must fix: a wrong result, a security hole, lost data, or a gap between what the
change claims and does. Name the input and the wrong result, or a command that
fails. Without that it is a suggestion or a question. Style that a linter covers
is not a finding.

## The answer

First line: ready to merge or not, and why. Then the must-fix items, worst first:
`file:line`, what goes wrong, the fix. Then at most
three suggestions, one line each. Say what you ran, in one line. Leave out empty
parts, the list of checks, and anything outside the change, except a serious hole
you passed on the way: one line. Delete what you made to try things.

## Worked example

> `app/api/invoices/[id]/route.ts:12`: returns the invoice without comparing its
> owner, so any signed-in user can read any invoice. Add `userId` to the query.

## Self-critique

- Every must-fix item names a file, a line, and the input that breaks it
- No finding appears twice, and none is there to make the list longer
