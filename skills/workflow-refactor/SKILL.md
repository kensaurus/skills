---
name: workflow-refactor
description: >
  Scoped, behavior-preserving refactor: map dependencies, change structure,
  run affected tests. Use when "refactor this", "reduce duplication", or
  "improve readability". Dead code → plan-dead-code. Repo-wide smells →
  audit-code-quality.
license: MIT
---

# Refactor

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Behaviour stays the same: a bug you find is reported, not fixed.

## Checks

1. **Old against new.** Before you start, note what the code answers to normal, odd and
   wrong input, or write that down as a test where the repo keeps such tests. Compare
   after. "The tests pass" proves only what they test.
2. **The odd cases are behaviour too:** which rule wins when two match, what happens for
   input nobody planned, the order of checks, the exact error.
3. **Everyone who uses it:** search for imports, re-exports, names in strings and config.
4. **Is it better?** The thing the user wanted to get rid of is gone, not moved. One
   function that still holds most of it is not a split.
5. **No new layer** without a second user for it. No option nobody asked for.
6. **Code moves, it is not rewritten:** comments, names and formatting stay, so the diff
   can be read.

Removing dead code: `housekeep-dead-code`. One pattern across the whole repo:
`burndown-full`.

## The answer

What is where now, in two or three sentences, and how you know the behaviour is the same:
the command and its result. A bug you saw and left in: one line. Leave out the checks
above. Delete what you made to compare.

## Worked example

> Three copies of the date format became `formatDate`. One of the three showed the year
> with two digits, and a report relies on it, so it kept its own call with that option.

## Self-critique

- Odd and wrong input was compared, not only the normal case
- No file changed that the move did not need
