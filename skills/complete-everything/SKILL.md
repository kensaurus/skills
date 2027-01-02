---
name: complete-everything
description: >
  Closure mode for one approved plan: finish every open item and connected
  deferral, verify each acceptance criterion, require completion-judge PASS.
  Use when "complete everything", "don't defer", "fix out of scope too", or a
  plan was falsely marked done.
---

# Complete everything

**Degree of freedom: HIGH**, except the two limits under "Stop and ask" and the
checklist format `[LOW freedom — run exactly]`. Do the work the way you would
without this skill, to the end, in one run. Then run the checks below.

Neighbors: `burndown-full` for one mechanical change across a repo.

## What "everything" is

- Every open or half-done item in the plan.
- What the plan or an earlier report parked ("later", "optional", "out of scope",
  "follow-up") and that belongs to the same goal.
- What you break on the way, and a fault that keeps an item from working.

It is not a general clean-up. Leave alone what the user ruled out, and every fault an item
can work without, even a small one beside your change: name a serious one, one line.

## Stop and ask

Only for: a missing key or access; a real choice about the product; destroying real
data, or a deploy to a live system that nobody asked for; sign-in, permissions,
secrets or payments where the project's rules want a yes. Ask one precise question,
and finish everything that does not depend on it. A failing test, a long job or an
unclear method is no reason to stop.

## A long plan

More than five open items, or work that may outlast this conversation: keep the
checklist in `.cursor/complete-everything-state.md`, in the format of
[references/state-file.md](references/state-file.md). The stop check reads that
file and sends the agent back while an item is open. A short plan needs no file.

## Checks before you say it is done

1. **Read the plan again, word by word.** Each number, name, status code and "also" in
   it is a requirement. Tick an item only when a command or a test has shown it.
2. **The order of events.** Do it twice, do it in the other order, do it with two
   people, do it when the thing is gone. Most wrong plans-come-true break here.
3. **Everyone who uses what you changed.** Search for the callers, run their tests.
   If an item, done to the letter, breaks one, reach its goal another way and say so.
4. **Both sides of a contract:** path, method, field names, error shape, and what the
   caller does with a failure. Tables, policies and functions the feature needs exist
   where it runs, or the report says "not deployed" with the command.
5. **Screens:** loading, empty, error and success each show something; look at it at 375
   and 1440 px. Labels in plain words.
6. **All the repo's checks, after the last edit.** A failure that was there before is
   named as such. No test weakened, skipped or deleted.
7. **The plan file itself:** tick what is done, if it has boxes.

For a wide change, have the `completion-judge` subagent check the result where it is
installed, and close what it finds.

## The answer

First: what works now, and whether all of it is done. Then only what the user has to
know: a behaviour that differs from before, a decision you took for them, what was not
checked and why, what you need from them. Name the command that proves it. Leave out
the list of steps, the checks above, and headings with nothing under them. Nothing in
the change that the plan did not ask for. Delete what you made to try things.

## Worked example

> The plan says "ship the invite screen"; an earlier report parked the permission rule
> as out of scope, so invites fail with 404. The rule belongs to the goal: write it,
> apply it where the user said to ship, send a real invite as a normal member.

## Self-critique

- Nothing is called "later", "follow-up" or "should work"
- The last paragraph promises nothing that could be done now
