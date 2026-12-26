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

# workflow-quality-gate — Pre-Release Go/No-Go

**Degree of freedom: MIXED.** Verdict and severity `[HIGH freedom]`; gate
order, Critical pause, and report table `[LOW freedom — run exactly]`.

Run before any production release. Each skill contributes a specific defect
class. The combined result is a single verdict.

Copy this checklist and tick items as you go:

```
- [ ] Step 1: Gate 0, optional: explore live, guest vs logged-in
- [ ] Step 2: Gate 1: red team; a Critical pauses: fix now or continue?
- [ ] Step 3: Gate 2: security audit; plan-security-audit when plan-only
- [ ] Step 4: Gate 3: bundle size against the 200 KB and 400 KB thresholds
- [ ] Step 5: Gate 4: performance against the LCP, CLS, INP thresholds
- [ ] Step 6: Gate 5: unit tests; suite passes, coverage gaps named
- [ ] Step 7: Verdict: any Critical, or any High without an owner and deadline, is NO-GO
```

Neighbors: `workflow-launch-ready`.

## How to reason

1. Observe: first read the repo's own release gates and ADRs, and what kind of
   release this is. Then note what each gate returned. A limit from this skill that
   the repo does not set is a recommendation, not a blocker, unless users would be harmed.
2. Interpret: blocker vs recommended; plan-only fork vs apply-now
3. Classify: GO / GO WITH CONDITIONS / NO-GO
4. Severity: any Critical, or any High without an owner and deadline, is NO-GO

## Worked example

> **Observe:** red-team finds unauthenticated `/api/export` dump; bundle 180 KB; LCP 2.1s; tests green.
> **Interpret:** export is Critical (data leak); later gates cannot make this a GO.
> **Classify:** NO-GO — pause after Gate 1 and ask fix-now vs continue-and-report.
> **Severity:** Critical outranks a clean bundle; do not paper it as GO WITH CONDITIONS.

## Self-critique before reporting

- Gates in order: an earlier Critical paused the remaining sweep or was explicitly continued
- Verdict matches rubric: Critical, or any High without owner+deadline ⇒ NO-GO
- Plan-only honored: user said plan-only ⇒ `plan-security-audit`, not `audit-security` fixes
- Right owner: dirty tree to a PR → `workflow-release-prep`; silent-bypass of CI → `audit-gate-logic`

---

## Gate sequence  [LOW freedom — run exactly]

```
0. EXPLORE    → test-exploratory (optional live probe: guest vs logged-in wander + diff)
1. RED-TEAM   → test-red-team    (adversarial: UX + pipeline + security + perf)
2. SECURITY   → audit-security   (static code review: OWASP, auth, RLS, secrets)
3. BUNDLE     → audit-bundle-size (JS payload: lazy loading, tree-shaking, chunks)
4. PERFORMANCE→ audit-performance (Core Web Vitals, LCP, CLS, INP)
5. UNIT TESTS → test-unit        (coverage gaps, regression suite green?)
```

Gate 0 is optional and does **not** replace Gate 1. Use it when the user asked to
wander / monkey-test / compare guest vs logged-in first. Run gates in order —
earlier gates often surface issues that make later gates redundant or change
their scope.

**Plan-only fork:** if the user asked for a burndown and no code changes,
replace Gate 2 with `plan-security-audit` (and `plan-rls-audit` /
`plan-secrets-audit` when those are the symptom). `audit-security` may
fix inline; do not use it when the user said plan-only. A question such as "is
this ready to ship?" is report-only: change no code unless the user asks for fixes.

---

## Running the chain  [LOW freedom — run exactly]

- Load each chained skill when its phase starts, not before. A loaded skill stays in context for the rest of the conversation, and after a compaction only the most recent ones come back.
- End each phase with one short result in plain words: what it produced, the evidence, and the next phase.
- From the second phase on, keep `.cursor/workflow-quality-gate-state.md` current under six headings: Objective and approved scope; Decisions and why; Done, with the command and its result; Tried and failed, with the reason; Next action; Waiting for approval. Write facts, not your reasoning, and no secrets. Never commit the file. Delete it before the final report, also when you stop blocked; if a later session needs it, keep it and name it in the report.
- After a compaction, or in a new session, load this skill again, read that file, check it against `git status` and the diff, and resume at the first unfinished phase. Only the user's own words are an approval: quote them in the file when they give one, and ask again when the file has no quote.
- A phase that reads a lot (an audit, a crawl, a long log) may run in a subagent where the host has one. Brief it with the phase's inputs and take back only the findings. Phases that act on this session's diff, browser or working tree run inline.

## Gate 1: Red team (read test-red-team)  [HIGH freedom]

> Load the `test-red-team` skill now and follow it.

Output: coverage matrix + severity-ranked defect list.

**Blocker for gates 2–5:** if any Critical defect is found in Gate 1, pause
and ask the user whether to fix it now or continue with the remaining gates.
Critical defects must be resolved before the verdict can be GO.

---

## Gate 2: Security audit (read audit-security)  [HIGH freedom]

> Load the `audit-security` skill now and follow it.

Focus on static code patterns missed by the live red team:
- Secrets hardcoded in source
- RLS policies absent or misconfigured
- Input validation missing on server-side handlers
- Auth guards missing on API routes

---

## Gate 3: Bundle size (read audit-bundle-size)  [HIGH freedom]

> Load the `audit-bundle-size` skill now and follow it.

Threshold: first-load JS > 200 KB (gzip) is a Medium defect; > 400 KB is High.

---

## Gate 4: Performance (read audit-performance)  [HIGH freedom]

> Load the `audit-performance` skill now and follow it.

Thresholds (Lighthouse mobile, simulated 4G):
- LCP > 4 s → High. Use the median of at least 3 runs; one slow run is a note, not a defect
- CLS > 0.25 → High  
- INP > 500 ms → Medium

---

## Gate 5: Unit tests (read test-unit)  [HIGH freedom]

> Load the `test-unit` skill now and follow it.

Check: does the existing test suite pass? Are there obvious coverage gaps in
the code path that was changed for this release? If the repo has no test suite,
report it as Medium. Make it High only when this release changes payment, login
or stored user data.

---

## Verdict format  [LOW freedom — run exactly]

```markdown
## Quality Gate Report — [App] — [Date]

### Verdict: GO / NO-GO / GO WITH CONDITIONS

### Blockers (must fix before release)
| # | Gate | Finding | Severity | File | Fix |
|---|------|---------|----------|------|-----|

### Recommended (fix soon, not blockers)
| # | Gate | Finding | Severity |
|---|------|---------|----------|

### Passed
- Gate 1 (Red team): [N] defects, [N] Critical, [N] High
- Gate 2 (Security): clean / [N issues]
- Gate 3 (Bundle): [X KB] first-load JS
- Gate 4 (Performance): LCP [X]s, CLS [X], INP [X]ms
- Gate 5 (Unit tests): [pass/fail], coverage [X%]
```

**GO** = no Critical or High blockers, all gates passed
**GO WITH CONDITIONS** = High defects present but agreed to fix post-release with a named owner + deadline
**NO-GO** = any Critical defect, or any High defect without an owner and deadline

This skill *runs* the sweep. Whether those gates can be silently bypassed or
gamed is `audit-gate-logic`. Taking the local working tree to a merge-ready
PR is `workflow-release-prep`.
