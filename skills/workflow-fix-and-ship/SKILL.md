---
name: workflow-fix-and-ship
description: >
  One bug-fix lifecycle: triage, reproduce, debug, regression test, fix, live
  check, PR, deploy verify. Use when "fix this bug and close the ticket",
  "patch this and ship", or a named production error. Many reports →
  workflow-feedback-to-closure.
license: MIT
metadata:
  chain: "test-playwright workflow-pr"
---

# workflow-fix-and-ship — Bug Fix Lifecycle

**Degree of freedom: MIXED.** Root-cause and surgical fix `[HIGH freedom]`;
reproduce-before-edit, regression test, and PR evidence
`[LOW freedom — run exactly]`.

Triage → fix → verify → ship. Every step leaves evidence.

Neighbors: `workflow-build-feature`, `debug-sentry-monitor`, `workflow-spec-tdd`.

## How to reason

1. Reproduce: exact local steps before any edit
2. Isolate: one-sentence root cause, not the crash site
3. Fix: smallest change plus a test that would have caught it
4. Prove: same repro is green; nearby flows still work

## Worked example

> **Reproduce:** checkout 500s when the cart has a deleted SKU; Sentry shows `TypeError` in `quoteCart`.
> **Isolate:** `quoteCart` assumes every line item still exists; deleted SKU yields undefined price.
> **Fix:** treat missing SKU as an invalid line + regression test with a deleted product id.
> **Prove:** Playwright retries the deleted-SKU cart → inline error, not 500; pay-happy-path still completes.

## Self-critique before reporting

- Reproduced first: steps were stated before the first edit
- Root named: "X because Y", not "it was broken"
- Regression test: a test that fails on the old code exists
- Right owner: many reports → `workflow-feedback-to-closure`; FE↔BE contract → `debug-fe-be-integration`

---

## Phase sequence  [LOW freedom — run exactly]

```
1. TRIAGE     → pull Sentry + logs, reproduce locally
2. ROOT CAUSE → isolate, identify, understand
3. FIX        → surgical change, matching tests
4. VERIFY     → test-playwright (confirm fix, catch regressions)
5. PR         → workflow-pr
6. POST-SHIP  → deploy-verify (optional if deploy is immediate)
```
The turn ends at the Done criteria (Phase 6 only when a deploy is in scope) or at a real gate — a decision only the user can make, a missing credential, a failing service. A phase summary is a progress note, not a stopping point.

---

## Running the chain  [LOW freedom — run exactly]

- Load each chained skill when its phase starts, not before. A loaded skill stays in context for the rest of the conversation, and after a compaction only the most recent ones come back.
- End each phase with one short result in plain words: what it produced, the evidence, and the next phase.
- From the second phase on, keep `.cursor/workflow-fix-and-ship-state.md` current under six headings: Objective and approved scope; Decisions and why; Done, with the command and its result; Tried and failed, with the reason; Next action; Waiting for approval. Write facts, not your reasoning, and no secrets. Never commit the file. Delete it before the final report, also when you stop blocked; if a later session needs it, keep it and name it in the report.
- After a compaction, or in a new session, load this skill again, read that file, check it against `git status` and the diff, and resume at the first unfinished phase. Only the user's own words are an approval: quote them in the file when they give one, and ask again when the file has no quote.
- A phase that reads a lot (an audit, a crawl, a long log) may run in a subagent where the host has one. Brief it with the phase's inputs and take back only the findings. Phases that act on this session's diff, browser or working tree run inline.

## Phase 1: Triage  [HIGH freedom]

Pull signals before touching code. Given a Sentry URL or issue ID, call `get_sentry_resource` with it; otherwise call `search_issues` with a Sentry-syntax query (for example `is:unresolved` plus a quoted fragment of the error message) and `limit: 5`. The tools default to the user's organization; call `find_organizations` only if a tool asks for `organizationSlug`.

Then pull Supabase logs if the bug may be data-related:
```json
supabase:query_logs
{
  "sql": "select timestamp, event_message, log_attributes['request.method'] as method, log_attributes['request.path'] as path, log_attributes['response.status_code'] as status_code from logs where source = 'edge_logs' order by timestamp desc limit 100"
}
```

**Reproduce locally before any code change.** State the exact repro steps.

If you cannot run commands yourself, still write the exact reproduce step (command, request, or click path) and the check that confirms the fix, so the user can run the red and green loop.

---

## Phase 2: Root cause  [HIGH freedom]

Follow the failing value back to where it first goes wrong. Change one thing at a
time, and keep a guess apart from what you saw. Then look for the same mistake nearby.

Required output: one-sentence root cause statement — "The bug is X because Y."

---

## Phase 3: Fix  [HIGH freedom]

Rules:
- Surgical change only — do not refactor unrelated code
- Write the regression test first and run it red on the unfixed code; after the fix, re-run the same command and see it pass
- If the fix requires a schema change, write the migration file and test it on a local or branch database. Apply it to the live project only when the user asked to ship; otherwise report it as still to apply
- A pre-existing bug you notice on the way is a follow-up in the PR description, not part of this fix
- The regression test is the only test this change adds unless the repo already keeps others for this path; scratch repro scripts stay out of the repo

---

## Phase 4: Verify (read test-playwright)  [LOW freedom — hand off]

> Load the `test-playwright` skill now and follow it.

Drive the live app through the exact repro scenario. Confirm the fix resolves it. Check that nearby flows still work (regression scope = files touched ± 1 level).

If the fix makes code run again or for longer, check what now runs each time
(error reports, banners, writes, paid calls), and have the regression test assert
that the user is told once.

---

## Phase 5: PR (read workflow-pr)  [LOW freedom — hand off]

Only when the user asked for a PR, a push or to ship. Otherwise leave the work
uncommitted and put the PR text in the report.

> Load the `workflow-pr` skill now and follow it.

PR description must include:
- Root cause (one sentence)
- Sentry issue link or repro steps
- Screenshot/recording showing the fix working

---

## Phase 6: Post-deploy smoke (optional — read deploy-verify)  [LOW freedom — hand off]

If deploying immediately after merge, read the `deploy-verify` skill.

Resolve the Sentry issue after confirming the fix is live in production.

---

## Done criteria  [LOW freedom — do not skip]

- [ ] Reproduced locally with exact steps
- [ ] Root cause identified (not just "it was broken"); a test that mocks the part under suspicion proves nothing about it
- [ ] Regression test added
- [ ] Smoke test confirms fix and no new breakage
- [ ] `git status --short` and `git diff --stat` read last: every changed file belongs to the fix; a file a tool wrote (dev server, formatter, lockfile) is reverted or named in the report
- [ ] PR open with root cause + evidence. If it cannot be opened, the final message starts with "not shipped" and why, and gives the PR title and body ready to paste
- [ ] Sentry issue resolved (after deploy confirmation)
