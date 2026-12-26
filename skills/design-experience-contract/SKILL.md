---
name: design-experience-contract
description: >
  Define what a key user action promises and derive FE, API, BE and DB duties
  from it. Use when "experience contract" or before building a key flow.
license: MIT
effort: high
metadata:
  chain: "design-api backend-error-handling audit-db-schema audit-ui-states"
---

# Design Experience Contract

Degree of freedom: MIXED. Intent, ending, values and seams `[HIGH freedom]`;
template fields, recovery types and the trace from obligation to contract line
`[LOW freedom: fill every field, invent nothing]`.

Define what one user action promises, then derive what each layer must do to
keep that promise. This skill defines; other skills build.

## How to reason

1. Intent: one sentence, in the user's words, of what they want from the action
2. Promise: time, reality, failure, absence, words, body, others, ending, seams
3. Derive: FE, API, BE and DB obligations, each traced to a contract line
4. Gap: if code exists, compare it to the contract and tag each gap with a code

## Worked example

> Orient: "add an expense"; intent "record what I just spent, right away"; embodiment.
> Expect: row shows within 100 ms; background sync p95 300 ms; offline says "saved on this device".
> Fail: sync conflict → `edit_input`, show both versions; undo 10 s, then soft delete (r0).
> Assume: one hand, right after paying; excluded: people who enter a week at once.
> Derive: db client UUID key, `deleted_at`, `actor_type`, amount in minor units; each traces to a line above.

## Self-critique before reporting

- Intent is the user's words, or marked as an assumption; never invented
- Every failure case has a recovery type and a next step
- All four absence states are defined separately
- Reversibility (r0, r1, r2) and the undo path are set
- Every obligation traces to a contract line; none floats free
- Every displayed value has one source of truth in `reality.displays`
- Right owner: building the endpoints → `design-api`; error code → `backend-error-handling`; schema → `audit-db-schema`; screen states → `audit-ui-states`

## When to use

- Before building a new feature, or a key action in an existing journey
- When `design-prd` lists key actions (usually five to ten per app)
- When a bug tracker shows two or more `reg`, `dup` or `dead` reports on one action
- Not for: visual polish (`enhance-web-ui`), marketing copy, per-page heuristics (`audit-ux`)

## Inputs

- The action and the journey it belongs to
- The user's goal in their own words. Ask if unknown; do not invent it
- Existing code for this action, if any
- Related bug reports, if the project collects them

## Procedure  [LOW freedom: fill every field]

Use the template in [references/contract-template.md](references/contract-template.md).
The codes, recovery types and repair order are in
[references/lenses-quick.md](references/lenses-quick.md).

1. Orient. State the intent in one sentence. Name the user stage (novice,
   intermediate, expert) and the relation to the technology: embodiment
   (input, editor), hermeneutic (dashboards, totals), alterity (AI, automated
   fixes), background (sync, notifications).
2. Expectation. Acknowledgement within 100 ms and its form; the expected
   result; the wait budget (p95) and what shows past it. Past 1 s show
   progress; past 10 s move it to the background and notify.
3. Continuity. The context to keep (draft, scroll, filters, selection), and
   what happens on interrupt and on session expiry.
4. Reality. Consistency model, read-your-writes, conflict policy, idempotency.
   Under `reality.displays`, list every number, status or success word the
   action changes: what is shown and where (`shows`), and the one place it
   comes from (`source_of_truth`). Two screens that compute the same value
   two ways are a `mis` waiting to happen. List every side effect and whether
   the user sees it before acting.
5. Failures. For each case: what the user sees, the recovery type (`retry`,
   `reauth`, `edit_input`, `contact`, `none_needed`) and the next step. Set
   reversibility (r0 undo on the spot, r1 with effort, r2 irreversible) and
   the undo path.
6. Absence. Not loaded, empty, failed and forbidden, each defined on its own.
7. Language. Map internal terms to the user's words; set units and formats.
8. Body and habit. Minimum target size and reach; the elements whose position
   or behaviour must stay stable, and how a change is announced.
9. Others. Make actors visible (human, ai, system). For AI actions, say how
   the user sees what it did and how to undo it.
10. Ending and values. How the user should feel when done; who has a stake and
    what is at stake (privacy, autonomy, trust).
11. Assumptions. The user this design has in mind, the script (what the UI
    makes them do), and who falls outside it.
12. Seams and repair. The boundaries to show on purpose (syncing, offline, last
    checked, how much evidence the AI has) and why; the preferred repair path and how
    visible the repair is.
13. Obligations. Derive FE, API, BE and DB duties from steps 2 to 12. Every
    obligation names the line it comes from.
14. Telemetry, gains and losses. The signals that prove the contract holds;
    what the design makes better and what it gives up.

## Output

- `experience-contracts/<domain>.<action>.yaml` from the template
- The obligations as a checklist in the PR or plan
- If code exists, the gaps between code and contract, each tagged with an
  experience code and evidence (`file:line`), in the finding format of
  [references/lenses-quick.md](references/lenses-quick.md)

In the reply, list gaps worst first, two sentences each: what the person sees, and the
fix with `file:line`. The full field list stays in the contract or plan file.

## Rules

- Plain words in the contract. No jargon the user would not say.
- Do not invent user goals. Ask, or mark the line as an assumption.
- Every gap needs evidence. No evidence, no finding.
- Prefer the highest repair step that works: prevent it, then let the user fix
  it on the spot, then guide them, before reaching for an AI or owner fix.
- Hand implementation to `design-api`, `backend-error-handling`,
  `audit-db-schema` and `audit-ui-states`.

## Verification

- Run the linter on every contract you wrote, and fix what it reports:
  `node <this skill's folder>/scripts/lint-experience-contract.mjs experience-contracts/`
  It checks that intent, expectation, continuity, reality, failures, absence,
  language, others, seams and repair are all present, and that each
  `reality.displays` row names a displayed value and its source of truth.
  It also fails on unfilled `<...>` values, on choices left open (`a | b`), on a missing
  absence state and on empty obligations.
  It needs only Node, no install. Do not write this path into the repo: it exists only on
  this machine.
- Every obligation traces to a contract line
- Every failure case has a recovery type and a next step
- All four absence states are defined
- Reversibility is set
- `ending`, `values`, `assumptions`, `seams` and `repair` are filled, or each
  says why it does not apply
- Gaps carry an evidence level (E0 to E4) and "falsifying test: yes / no",
  never a confidence number

## Mushi Mushi (planned, not live)

Planned: Mushi Mushi will read the `experience-contracts/*.yaml` files in a
connected repo and use the `reality.displays` rows to predict `mis` (numbers
that disagree) before anyone reports it, by comparing each displayed value
with its named source of truth and flagging a screen that computes it another
way. No Mushi Mushi release reads these files yet (checked 2026-12-09), so
today the contract is for your team, your agent and the linter. The codes and
evidence levels come from Mushi Mushi's `docs/experience/` (CC BY 4.0).

Full reference, with a second worked example (dispatching an AI fix):
[EXPERIENCE-CONTRACT.md](https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-CONTRACT.md)
and [EXPERIENCE-LENSES.md](https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-LENSES.md).
