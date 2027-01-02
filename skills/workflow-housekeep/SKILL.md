---
name: workflow-housekeep
description: >
  Repo maintenance: sync the README, remove dead artifacts, update
  dependencies safely. Use when "housekeep", "clean up repo", "update README",
  or "update dependencies". Unused exports → plan-dead-code. Parked work →
  housekeep-backlog.
license: MIT
---

# Housekeeping

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below.

It covers three things: the README tells the truth, dead files go, dependencies are
current. Nothing else changes.

## Checks

1. **Each fact in the README against the code:** ports, commands, settings, limits,
   prices, paths. The code is right unless something says otherwise. Every setting the
   code reads is named.
2. **Dead means proven.** No import, no mention in scripts, config, docs or CI, no
   loading by name. Then delete it. Not sure: list it, do not delete it.
3. **Leftovers:** `.orig`, `.bak`, editor files, logs, build output in git.
4. **Never** data, secrets, migrations, or something a user made, without a yes.
5. **Dependencies** only if there are any: patch and minor updates, tests after each. A
   major version: read its changelog, then ask.
6. **It still works:** start it and run the checks after the last change.
7. **One subject at a time,** so each can be undone. Commit only when asked.

Unused exports in a large repo: `plan-dead-code`. Several repos or old branches:
[references/many-repos.md](references/many-repos.md).

## The answer

What was wrong and is right now, one line each. Then what you would also remove or
change, as a question. No new files, no new rules, no new sections in the README that
nobody asked for. Leave out the checks above.

## Worked example

> README said `npm run dev`; the script is `npm start`. Removed `OldButton.tsx`: no
> import, no mention, last touched two years ago. Tests pass.

## Self-critique

- For each deleted file there is a search that found nothing
- Each changed sentence in the README was checked in the code
