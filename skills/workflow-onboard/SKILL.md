---
name: workflow-onboard
description: >
  First-contact orientation for an unfamiliar codebase. Use when "I'm new to this repo",
  "orient me", "explain this codebase", "what does this do?", "onboard me", "first day on
  this project", or "catch me up on the codebase".
license: MIT
context: fork
agent: Explore
background: false
---

# Onboard to a repo

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Change nothing.

## Checks on the tour

1. **Did you run it?** The install, start and test commands come from the repo, and you
   say which you ran and what happened.
2. **One request or click from start to end,** with the files it passes. That teaches
   more than a list of folders.
3. **The rules of the house:** AGENTS.md, CLAUDE.md, CONTRIBUTING, decision records. The
   two or three that a newcomer would break first.
4. **What is not finished or does not work,** from plans, recent commits and what you saw.
5. **Settings the code reads** that the README does not name. Names only, never values.
6. **What a push does:** does a push to the main branch deploy?
7. **Where to start:** the one file to read first, and why.

## The answer

It fits on one screen: about 25 lines. What it is, in one sentence; how to run it; the
path of one request; the rules; what to watch out for; where to start. Skip what the file
names already say, tables of every folder, and parts that are empty here. A detail a
newcomer needs in week two can wait for their next question.

## Worked example

> An order comes in at `server.js`, `routes.js` picks the handler, `orders.js` does the
> work and `store.js` writes `data.json`. Read `orders.js` first: the rules are there.

## Self-critique

- It is shorter than the README, or the README was very short
- Each claim has a file behind it
