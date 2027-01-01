---
name: complete-everything
description: >
  Closure mode for one approved plan: finish every open item and connected
  deferral, verify each acceptance criterion, require completion-judge PASS.
  Use when "complete everything", "don't defer", "fix out of scope too", or a
  plan was falsely marked done.
---

# Complete Everything

**Degree of freedom: MIXED.** Relevance of parked items `[HIGH freedom]`;
state-file ticks, verification ladder, and completion-judge
`[LOW freedom — run exactly]`.

Neighbors: `burndown-full`.

## How to reason

1. Observe: plan items, parked quotes, git diff, baseline failures
2. Interpret: connected to the approved goal vs explicit non-goal
3. Classify: plan / previously-parked / discovered / human-gate
4. Severity: an unchecked acceptance criterion blocks the report

## Worked example

> **Observe:** plan says to ship; it shipped the UI; "out of scope" noted the RLS migration file; live API 404s.
> **Interpret:** the parked migration is connected — the UI cannot work without it.
> **Classify:** previously-parked now in scope; deploy+verify the RPC.
> **Done:** state file ticked with evidence; completion-judge PASS.

## Self-critique before reporting

- Evidence: every tick cites a fresh command/result
- No deferral language: connected parked work was closed, not restated
- Judge: `completion-judge` ran; CONTINUE loops back
- Right owner: one mechanical pattern → `burndown-full`; dirty-tree PR → `workflow-release-prep`

## Completion contract

Drive the approved outcome through implementation, repair, and verification in
one continuous run. Do not stop at phase boundaries or ask whether to continue.
Do not claim success from memory, compilation alone, or the original plan's
checkboxes.

The **closure set** contains:

- every unfinished or partially finished plan item;
- every `out of scope`, follow-up, optional, nice-to-have, or future-work item
  parked by the plan or prior completion report that is materially connected to
  the approved goal;
- every defect, missing test, contract mismatch, or regression discovered in
  the affected blast radius;
- every failure introduced by the work or blocking proof of the outcome.

This is not permission for unrelated repository-wide cleanup. Do not silently
reopen explicit user non-goals, rejected features, or unrelated pre-existing
debt. Record those as baseline context, not closure items. If relevance is
unclear, decide from the approved user outcome; ask only when the answer would
materially change product behavior.

Only these may block execution:

- missing credentials, access, or a real endpoint/contract;
- destructive production-data operations or irreversible external actions;
- auth behavior, RLS semantics, secrets, payments, destructive data mutation,
  or an unconfirmed deployment target where project rules require approval;
- a deploy to a live target that neither the request nor the plan asks for;
- a genuine product decision with materially different valid outcomes.

Ask one precise question immediately when blocked. Effort, context length, an
uncertain implementation approach, or a failing test are not blockers. A
blocker stops only what depends on it: with no shell, browser or network, make
every change you can without it, then mark only the checks that need it
`blocked by: <what is missing>` and name the commands still owed.
Your turn ends in one of two shapes: the Phase 4 report after completion-judge PASS, or a single precise question on a real blocker. It does not end with "should I continue?", with a summary of the remaining items, with "I'll pick this up next", or with a partial ladder run. Before ending your turn, read your last paragraph: if it describes work you could do now, do it.

## Phase 0 — Recover scope and establish a baseline

1. Read the full plan, including appendices, exclusions, acceptance criteria,
   and checked items. If no path is supplied, inspect `.cursor/plans/`, the
   conversation, and recent plan/report files.
2. Read the prior completion report or chat summary. Search plan and report
   text for parked work:

   ```bash
   rg -n -i \
     'out of scope|follow[- ]?up|nice to have|later|defer(red)?|skip(ped)?|not in this (pr|pass|phase)|left as|TODO|FIXME|won.t do|optional|future work|beyond scope' \
     <plan-and-report-paths>
   ```

3. Inspect `git status`, staged and unstaged diffs, and recent commits. Do not
   overwrite unrelated user work.
4. Discover exact verification commands from manifests, CI, `AGENTS.md`,
   `CLAUDE.md`, README files, Makefiles, or equivalent project tooling.
5. Run the cheapest representative baseline checks before editing when
   practical. Record pre-existing failures so later results distinguish
   regressions from baseline debt.
6. Convert every closure item into an observable acceptance statement: what a
   user can do, which contract holds, or which test/command proves it.

Announce: **"Closing N items (P planned + D previously parked + G discovered).
No plan-related deferrals this run."**

## Phase 1 — Externalize the work

Create `.cursor/complete-everything-state.md` as the durable source of truth:

```md
# Complete Everything: <approved outcome>
Plan: <path or conversation>
Baseline: <commands and pre-existing failures>
Verify: typecheck=`...` lint=`...` test=`...` build=`...` e2e=`...|none`
Authorized: <what the user allowed: edit, commit, push, deploy, spend> · Not authorized: <what they ruled out>
Next action: <the one step a fresh session takes first>

## Plan items
- [ ] <item> — acceptance: <observable proof>

## Previously parked — now in scope
- [ ] <item> — parked as: "<short quote>" — acceptance: <proof>

## Discovered while closing
- [ ] <item> — source: <test/diff/runtime/review> — acceptance: <proof>

## Human gates
- [ ] <item> — blocked by: <real blocker> — question: <one precise ask>

## Verification ladder
- [ ] changed-file diagnostics
- [ ] typecheck
- [ ] lint
- [ ] tests that reach the changed code, callers included
- [ ] related/full tests
- [ ] API contract verification (if applicable)
- [ ] build (if configured)
- [ ] real user-flow smoke (if applicable)
- [ ] independent completion judge

## Evidence and decisions
- <timestamp or milestone>: <command/result or decision/rationale>

## Rejected, and why
- <approach not taken or tried and failed>: <the reason, one line>
```

The header and the last two sections are what a session resumed after a
restart or a compaction needs: what it may do, what to do next, what was
proved, and what not to try again. Keep `Next action` current at every
milestone. Write decisions and facts, not your reasoning. Plain bullets only
outside the checklists: every `- [ ]` line counts as open work.

A ladder rung the repo cannot run (no typecheck, no build, no UI) is written
`- [-] <rung> — n/a: <evidence it is absent>` when the Phase 0 baseline shows
it is missing. `[-]` means not applicable, never passed. The Stop hook skips a
`[-]` line only when it carries an `n/a:` reason, and completion-judge checks
that reason.

Mirror the milestones in the runtime's native task list when available. The
state file wins after context compaction: re-read it before each milestone and
before any completion claim.

### Arm host-level continuation

Instruction text alone cannot reliably prevent premature stops. Use the host's
continuation mechanism in addition to the state file:

- **Cursor and Claude Code:** the packaged Stop hook reads
  `.cursor/complete-everything-state.md` and continues the turn only while
  actionable unchecked items remain. It ignores completed states, errored or
  aborted turns, human-gate-only states, items marked
  `blocked by: <who or what>`, and a state file untouched for 24 hours. Each
  conversation gets three follow-ups while none of the items it saw closes;
  closing one restores them, and another agent's edits neither spend nor
  reset them. The counter lives outside the repo, in
  `~/.cache/kenji/completion-gate/`. Claude Code labels each block
  "Stop hook error occurred" — that is the gate working, not a failure. If
  hooks are disabled, continue manually from the state file; do not lower
  the completion contract.
- **Claude Code 2.1.139+:** start the run with:

  ```text
  /goal All actionable items in .cursor/complete-everything-state.md are checked, every applicable verification gate has fresh passing evidence after the final edit, and completion-judge returns PASS at the claimed completion level.
  ```

  `/goal` supplies an independent per-turn evaluator. The state file remains
  the auditable source of truth. If `/goal` is unavailable or hooks are
  disabled, continue the same workflow without pretending the evaluator ran.

## Phase 2 — Close every item

Work in small, independently verifiable milestones. For each item:

1. Mark it in progress in the native task list; keep it unchecked in the state
   file until its acceptance evidence exists.
2. Read the relevant implementation and tests. Before you change something
   other code uses, search for its callers, follow re-exports and new names, and
   list the tests that reach them. Run those before the edit and after; with no
   shell, read them against the new behavior. If the item, done to the letter,
   breaks a caller, meet its goal another way and say so. Preserve public
   behavior unless the approved plan explicitly changes it.
3. Implement the root-cause fix with surgical edits — change the lines the fix needs, not whole files. Do not delete features, narrow behavior, weaken tests, blanket-update snapshots, or silence errors to get green.
4. Add or update tests whenever behavior, contracts, or error handling change.
5. Run the cheapest focused validation. Repair failures before moving on.
6. Append newly discovered connected work to **Discovered while closing** and
   close it in this run. Never hide it in the final report as a follow-up.
7. Tick the item only after recording its evidence.

If the approach is uncertain, look it up in the official docs (`research`),
record the decision and source, then implement. Delegate to a subagent only a sizeable, independent track — a read-only inventory, a test run whose output you do not need in your context, or parallel verification — never a handful of tool calls. Brief it once with everything it needs, launch independent subagents in one message, and keep the closure set and integration in the main agent.

### Checks by what changed

Do these here, for each kind of change in the closure set, and add the result
to the item's evidence. The named skill holds more detail; load it only when
the check turns up a problem you cannot place.

- Logic: a test that fails without the change and passes with it (`test-unit`).
- API, route, RPC or webhook: compare path, method, field names, and error shape
  on both sides, and check what the caller does with a failed response
  (`audit-fe-api`, `debug-fe-be-integration`).
- Screen, structure: use the repo's shared parts and tokens. Group related
  items under plain titles, with one main action. No single stack of
  everything on the left, no page that is only a longer list on desktop.
- Screen, states: loading, empty, error and success each show something. A
  failed save puts the old value back, or keeps what was typed, and says so.
- Screen, meaning: someone who has never seen it can say from the page alone
  what it is for and what to do next. Every press answers in place, and "no
  answer came" is not called a failure (`enhance-self-explaining-ui`).
- Screen, look: open it at 375 and 1440 px, take screenshots and look at them
  (`test-playwright`, `protocol-browser-anti-stall`). Replace the default
  looks: gradient hero, three equal cards, emoji as icons, pills on every
  control, text in a colour too close to its background.
- Text people read (labels, messages, articles, README): plain words, no code
  names, one idea per sentence, the point first. Cut inflated words (seamless,
  robust, unlock, elevate), "not just X but Y", reflex threes and closing
  flourishes; put a fact there or nothing. Keep every fact (`docs-writer`).
- Speed (fetching, lists, images, heavy rendering): measure before and after on
  the same path (`audit-performance`).
- Schema, RPC, edge function, RLS, bucket, secret or cron: keep the
  migration file in the repo. Deploy to a local, preview or staging target; to a
  live one when the request or the plan says to ship, else show the command and
  ask. Then call it as the client role (`full-stack-ship-discipline`).
- Rename or migration: a search for the old form returns nothing
  (`burndown-full` for a wide one).

A check you cannot run here is owed, not passed: name it in the report.

## Phase 3 — Full post-enhancement verification

Completion requires fresh evidence from this run. Execute every applicable step
in this order:

1. Re-read the state file. Zero closure items may remain unchecked. A human gate
   means the run is **blocked**, not complete.
2. Review the full diff against the plan, parked-item inventory, acceptance
   statements, and repository conventions.
3. Run diagnostics on changed files and fix introduced issues.
4. Run the configured whole-project or affected-package typecheck.
5. Run lint/format checks using the repository's commands.
6. Run the tests that reach the changed code, callers included, then the full
   suite when the blast radius needs it.
7. Run API/FE-BE/runtime truth checks when those surfaces changed. Verify remote
   backend objects and client roles when required.
8. Run the build when configured.
9. For user-facing changes, drive the real flow in a headed browser or the
   repository's own E2E harness. Confirm console, network, saved data, a failed
   save, and the screenshots from Phase 2. Fix what looks wrong before the judge.
10. Re-run any gate invalidated by a later fix.
11. Invoke the `completion-judge` subagent with the approved outcome, state-file
    path, relevant diff range, baseline, and fresh command/runtime evidence.
    - `PASS` permits the closure report at the judge's claimable level.
    - `CONTINUE` adds every finding to the state file and returns to Phase 2.
      Next round, give the judge its last verdict and the diff since then.
    - Its "Record fixes" are corrected in the notes, with no new round.
    - `BLOCKED` records the precise human gate; it is not completion.

On failure: diagnose, add the repair to the state file, fix it, and restart from
the failed gate. Never report "known failure, ship anyway." If a whole-project
gate failed before the run, fix it when connected to the closure set or when it
blocks proof; otherwise report the unchanged baseline failure separately
without mislabeling the plan closure as a fully green repository.

## Phase 4 — Evidence-only closure

Use this structure:

```md
## Complete Everything — report

**Goal:** <approved outcome>
**Changed:** <what now works, and where>
**Users will see:** <any text, format or behaviour that differs from before, or none>
**Closed:** <each item by name: planned, parked, discovered>
**Blocked on you:** none | <real blocker and one precise question>

### Evidence
- diagnostics: `<tool/command>` → <result>
- typecheck: `<command>` → <result>
- lint: `<command>` → <result>
- tests: `<command>` → <result>
- API / FE-BE: `<check>` → <result>
- performance: `<measurement>` → <result>
- build: `<command>` → <result>
- user flow: `<flow>` → <result>
- screens and text: `<screenshots looked at>` → <what was fixed>
- completion judge: `PASS` — claimable level: <level>

### Baseline unrelated failures
- none | <failure that existed before and why it is outside the closure set>

### Intentionally unchanged
- none | <explicit user non-goal or protected human gate>
```

Leave out evidence rows that do not apply. Keep the checks that ran and the ones still
owed.

Forbidden success language: "left as follow-up", "out of scope for now", "can
be done later", "should work", "probably fine", or any claim unsupported by
fresh evidence.

The person may read only your last message. Send the report once, after the judge has
passed. If the stop hook or a late check still sends you back after it, end with the
whole report again: what changed
and where, what was not checked, what you need from them.

Leave `.cursor/complete-everything-state.md` fully ticked as the audit trail
unless the user asks to remove it.

## Relationship to other workflows

- `complete-everything` closes plan intent, parked work, behavior, and evidence.
- `housekeep-backlog` inventories parked work across the repo into
  `BACKLOG.md`; this skill executes one approved plan from that register
  (or from a named plan file).
- `burndown-full` proves repo-wide mechanical pattern coverage.
- `workflow-quality-gate` assesses release readiness; it does not replace this
  implementation loop.
- `verification-before-completion` defines the evidence levels and mandatory
  final gate used by this workflow.
- `completion-judge` is the independent read-only verdict; the implementation
  agent cannot self-certify a wide closure run.
- `workflow-git-commit` may create the scoped commit only when requested;
  it never pushes. `workflow-pr` may push/open/manage only when requested.
  Whole dirty-tree preparation is `workflow-release-prep`, which stops
  before merge.
