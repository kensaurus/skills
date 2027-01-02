# The checklist file

For a long plan only. Create `.cursor/complete-everything-state.md`:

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

## The stop check

Instruction text alone cannot reliably prevent premature stops. Use the host's
continuation mechanism in addition to the state file:

- **Cursor and Claude Code, if the user added the hooks:** the Stop hook reads
  `.cursor/complete-everything-state.md` and continues the turn only while
  actionable unchecked items remain. It acts only on a list this session wrote. It ignores completed states, errored or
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

Leave the file fully ticked at the end, unless the user wants it gone. Do not commit it.
