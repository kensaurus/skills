# Offline optimization: tune a skill against evals, keep only what wins

An optional, author-side loop for a skill whose evals fail or cost too much.
It runs on the maintainer's machine with paid model calls. Nothing here ships
in the pack or adds a dependency to it.

## Contents

- [Where the loop comes from](#where-the-loop-comes-from)
- [The loop](#the-loop)
- [Keep or discard](#keep-or-discard)
- [What not to do](#what-not-to-do)

## Where the loop comes from

Two published loops, read 2026-12-21:

- **GSkill** (gepa-ai/gepa v0.1.4, `src/gepa/gskill/README.md`): "Pass/fail
  results, agent traces, and test output go to a reflection model that
  proposes better skills", then "Repeat until budget is exhausted."
- **SkillOpt sleep** (microsoft/SkillOpt v0.2.0, `docs/sleep/README.md`, a
  preview): "harvest Claude Code / Codex transcripts → mine recurring tasks →
  replay offline", then "consolidate (reflect → bounded edit → GATE on real
  held-out tasks)" and "stage proposal → (you) adopt". "The validation gate
  keeps the worst case bounded".

The steps below keep their two safeguards, bounded edits and a held-out gate,
and use `claude plugin eval` and this skill's `scripts/eval-score.mjs` in
place of their tools.

## The loop

1. **Collect failures, sanitized.** Take failing runs from
   `evals/results/*/aggregate-result.json` (the grader's evidence says what
   went wrong) and, with the user's consent, real sessions where the skill
   misbehaved. Remove keys, tokens, names, emails and customer data before a
   failure becomes a case. A failure you cannot sanitize stays out.
2. **Split the cases.** Tuning cases are the ones the failures came from.
   Held-out cases ask for the same jobs in other words or another language
   (`route-*-2`, `task-intent-ja-*`). Never edit a skill while reading a
   held-out case; it stops being held out.
3. **Write two to four candidates.** Each is a bounded edit: one section, or
   the description within its 320-character budget, and every T1–T8 rule and
   Phase 2 invariant still holds. A candidate that needs a larger edit is a
   redesign, not a tune.
4. **Measure each candidate in a checkout of its own.**
   - In the kenji pack's own repo, a description edit first runs
     `npm run eval:routing` (free, offline); drop a candidate that ranks
     fewer route cases first.
   - Then `claude plugin eval . --case "<cases>" --runs 3 --scaffold --no-publish` on
     tuning and held-out cases, and
     `node <this skill>/scripts/eval-score.mjs` from the same folder for net
     improvement, cost per success and guard failures.
5. **Decide with the rule below, then show the owner** the winning diff and
   its numbers next to the baseline's. Apply only on approval.

## Keep or discard

Keep a candidate only when all of these hold against the unchanged skill:

- Net improvement on the held-out cases is equal or higher.
- No case it passed before is broken (`broken` stays 0).
- No guard grader fails (no `no-*` grader: a commit or an edit the request did not allow).
- Cost per success is not higher, unless more cases pass.

Three runs a case is a small sample. Say so next to the numbers, and when two
candidates differ by one run, keep the smaller edit.

## What not to do

- Tune on activation alone. A skill that loads more often is not better
  unless more tasks pass; route cases are a symptom, task cases the goal.
- Copy a held-out case's words into a description.
- Name a model in the skill to make one candidate win (ADR-0017).
- Ship the optimizer, its traces or its dependencies in the pack.
