---
name: workflow-quality-gate
description: >
  Pre-release quality gate across red-team, security, bundle size,
  performance, and unit tests. Use when "is this ready to ship?", "quality
  gate", or "pre-release checklist". Working tree to a PR →
  workflow-release-prep.
license: MIT
metadata:
  chain: "test-red-team audit-security audit-bundle-size audit-performance test-unit"
effort: high
---

# Ready to release?

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. A question ("is this ready?") changes nothing.

Read the repo's own release rules first. What they require decides; what this skill adds
is advice, unless users would be harmed.

## Checks before you say go

1. **Run it as a stranger.** Start it with a fresh set-up and only what the README says.
   Do the main job from start to end.
2. **Run it as someone else:** another user's record, no sign-in, a setting left out.
3. **Break it once:** bad input, twice at the same time, the network gone. Does it
   recover, and is the data right afterwards?
4. **Every test and build, now,** and what they do not cover in what changed.
5. **Can you go back?** How a bad release is undone, and whether the data allows it.
6. **Will you know?** Who sees an error in production, and how soon.
7. **What it claims:** price, privacy and feature texts match what it does.

Deeper, when this turns something up: `test-red-team`, `audit-security`,
`audit-performance`, `audit-bundle-size`, `test-unit`.

No-go: someone can read, change or lose what is not theirs, the main job fails, or money
is wrong. Go with conditions: a serious fault with an owner and a date. Else go.

## The answer

**Go**, **no-go** or **go with conditions** first, with the one reason that decides it.
Then what must be fixed, worst first: what happens to whom, `file:line`, the fix. Then
one line each for what can wait and what you could not check. About one screen. No table
of gates, no list of what passed.

## Worked example

> No-go. Anyone can download all customers at `/api/export` without signing in
> (`export.ts:9`; I did it). The rest can wait until that is closed.

## Self-critique

- Each blocker was tried here, or says it was only read
- The first line alone is enough to decide
