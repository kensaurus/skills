---
name: workflow-build-feature
description: >
  Build a feature end to end: spec and TDD, implement, unit tests, Playwright
  check, PR. Use when "build a feature" or "implement this end-to-end".
  Spec/TDD loop only → workflow-spec-tdd. One bug → workflow-fix-and-ship.
license: MIT
metadata:
  chain: "workflow-spec-tdd test-unit test-playwright workflow-pr"
---

# workflow-build-feature — End-to-End Feature Build

**Degree of freedom: MIXED.** How to implement Phase 2 `[HIGH freedom]`;
phase order and "no implementation before RED" `[LOW freedom — run exactly]`.

One command that runs the full feature loop. Don't skip phases — each gate
catches a class of defects the next phase can't.

## How to reason

1. Contract: what observable behavior is in / out of scope?
2. Sequence: which phase is next, and what would skipping it hide?
3. Prove: RED was real; GREEN and smoke cover the contract
4. Handoff: PR evidence is complete; no silent "looks done"

## Worked example

> **Contract:** "add a forgot-password link" — email reset, not a magic-link login rewrite.
> **Sequence:** spec + RED on the request-reset handler before any UI.
> **Prove:** RED failed on missing route; GREEN + Playwright submits the form and sees the check-email state.
> **Handoff:** PR links the spec, the RED/GREEN commands, and the smoke screenshot.

## Self-critique before reporting

- Phases intact: none of spec / RED / unit / smoke / PR were skipped
- RED was real: the failing test existed before implementation
- Full-stack: if data was touched, the migration was applied and verified (on the remote only if the user asked to ship)

---

## Phase sequence  [LOW freedom — run exactly]

```
1. SPEC        → workflow-spec-tdd (contract, plan, RED test)
2. BUILD       → implement against the spec (GREEN)
3. UNIT TEST   → test-unit (edge cases, mocks, coverage)
4. SMOKE       → test-playwright (drive the live app as a real user, fix pain points)
5. PR          → workflow-pr (create PR with test evidence)
```
The turn ends at the Done criteria or at a real gate — a decision only the user can make, a missing credential, a failing service. A phase summary is a progress note, not a stopping point.

---

## Running the chain  [LOW freedom — run exactly]

- Load each chained skill when its phase starts, not before. A loaded skill stays in context for the rest of the conversation, and after a compaction only the most recent ones come back.
- End each phase with one short result in plain words: what it produced, the evidence, and the next phase.
- From the second phase on, keep `.cursor/workflow-build-feature-state.md` current under six headings: Objective and approved scope; Decisions and why; Done, with the command and its result; Tried and failed, with the reason; Next action; Waiting for approval. Write facts, not your reasoning, and no secrets. Never commit the file. Delete it before the final report, also when you stop blocked; if a later session needs it, keep it and name it in the report.
- After a compaction, or in a new session, load this skill again, read that file, check it against `git status` and the diff, and resume at the first unfinished phase. Only the user's own words are an approval: quote them in the file when they give one, and ask again when the file has no quote.
- A phase that reads a lot (an audit, a crawl, a long log) may run in a subagent where the host has one. Brief it with the phase's inputs and take back only the findings. Phases that act on this session's diff, browser or working tree run inline.

## Phase 1: Spec (read workflow-spec-tdd)  [LOW freedom — run exactly]

> Load the `workflow-spec-tdd` skill now and follow it.

Key outputs:
- Written spec (what it does, what it doesn't do, acceptance criteria)
- File-mapped implementation plan (which files to create/edit)
- A RED failing test that encodes the acceptance criteria

When the ask is loosely specified, read the relevant routes, schema, tests, and sibling features broadly before writing the spec, so it is grounded in what the repo does rather than the first plausible reading.

**Do not write implementation code until the spec and RED test exist.**

---

## Phase 2: Build  [HIGH freedom]

Implement against the spec. Rules:
- Re-run the exact RED command from Phase 1 until it passes, and keep its output for the PR
- One logical change per commit
- Match the file patterns already in the repo — no new abstractions unless the spec calls for them
- Full-stack: if the feature reads/writes data, test the migration on a local or branch database; apply it to the remote only if the user asked to ship, and then before the frontend
- Scope stays where the spec put it. A pre-existing bug you find on the way is a follow-up in the PR description, not part of this change. Scratch scripts and one-off checks stay out of the repo. Edit files surgically — change the lines the feature needs, do not rewrite the file around them.

---

## Phase 3: Unit tests (read test-unit)  [LOW freedom — hand off]

> Load the `test-unit` skill now and follow it.

Focus on:
- The new code's happy path, error paths, and edge cases
- Any shared utility functions introduced

---

## Phase 4: Smoke test (read test-playwright)  [LOW freedom — hand off]

> Load the `test-playwright` skill now and follow it.

Drive the live app through the new feature as a real user. Fix pain points inline (full-stack: UI + API + DB). Capture screenshots as evidence.

Before any browser action, apply `protocol-browser-anti-stall` rules.

---

## Phase 5: PR (read workflow-pr)  [LOW freedom — hand off]

Only when the user asked for a PR or a push. Otherwise leave the work uncommitted and put
the PR text in the report.

> Load the `workflow-pr` skill now and follow it.

Include in the PR description:
- Link to the spec / acceptance criteria
- Screenshots or screen recording from Phase 4
- Migration notes if schema changed

---

## Done criteria  [LOW freedom — do not skip]

- [ ] Spec written, its reading and assumptions named (user asked only where a wrong guess is costly)
- [ ] RED test exists and was failing before implementation
- [ ] Implementation makes test GREEN
- [ ] Unit tests cover happy path + at least one error path
- [ ] Smoke test drove the live app and found no blockers
- [ ] DB migration (if any) applied and verified on the remote if the user asked to ship; otherwise tested locally and named as still to apply
- [ ] PR open with description and evidence, if the user asked for a PR or a push. If not: the work left uncommitted, the PR text in the report, and one line saying so
