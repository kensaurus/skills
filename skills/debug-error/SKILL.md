---
name: debug-error
description: >
  Diagnose one bug with hypotheses and runtime evidence before fixing. Use
  when "debug this error" or behavior is unexpected. FE↔BE mismatch →
  debug-fe-be-integration. Bug to PR → workflow-fix-and-ship. Sentry backlog
  → debug-sentry-monitor.
license: MIT
effort: high
---

# Debug an error

**Degree of freedom: HIGH.** Find the cause the way you would without this skill.
Then run the checks below before you report or fix.

**Was a fix asked for?** "Why", "find out", "look into" and "原因だけ" ask for
the cause: change no file, and offer the fix in one line. "Fix", "直して", or a
pasted error with no stopping point: fix it too.

## Checks before you call it the cause

1. **Seen, not guessed.** Run one command that shows the user's exact symptom. If you
   cannot, say so, and give the command or click path that would.
2. **The producer, not the crash line.** Where did the bad value come from, and why was
   it allowed? A `?.` or a catch at the crash line hides it.
3. **Does it explain all of it?** Who has the problem and who does not, since when, how
   often. A cause that explains only half is not the cause yet.
4. **Try to prove it wrong.** Say what else you would see if it were true, and look.
   Two possible causes: run the check that tells them apart.
5. **The same cause elsewhere.** Follow the item through every state and every worker
   that handles it. List other places it can hit, marked proven or read in code.
6. **What changed?** `git log` around the first report, the last deploy, new data.

For an error from production, read the event in Sentry (or what the project uses)
before the code: stack, release, tags. For data, look at the row. For a library,
search the exact message in its current docs.

## When you fix it

Read [references/fix-verify-prevent.md](references/fix-verify-prevent.md) before
the first edit. A limit in the request, such as "don't commit", holds throughout.

## The answer

The cause in the first sentence, in plain words. Then the evidence (`file:line`, the
command and what it printed), how to see it yourself, and the fix or what you
changed. Leave out the ideas that turned out wrong, the checks above, and other
bugs, unless one is serious: then one line. Delete what you made to try things.

## Worked example

> People who signed up but never finished their profile get a blank account page. The
> API returns `null` for them (`api/profile.ts:31`), and the card reads `.email` from
> it (`ProfileCard.tsx:14`). Fix: return an empty profile, and show "Finish your
> profile".

## Self-critique

- The symptom was seen, or the report says it was not
- The cause explains who has the problem and who does not
- Cause only, when that was the ask: no file changed
