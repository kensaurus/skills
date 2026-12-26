# Experience contract template

Copy this into `experience-contracts/<domain>.<action>.yaml`. Fill every field, or write why it does not apply. Every obligation at the end names the line it comes from.

## Contents

- [Template](#template)
- [Field notes](#field-notes)

## Template

```yaml template
contract_version: 1
action: <domain>.<action>          # e.g. expense.create
title: <the action, in the user's words>
owner: <who maintains this contract>

# Intent first
intent: "<what the user wants to achieve through this action, in their words>"
journey: <the journey it belongs to>
user_stage: [novice, expert]       # stages this design supports
relation: embodiment                # embodiment | hermeneutic | alterity | background

# Time
expectation:
  ack:
    within_ms: 100
    form: "<how receipt is shown>"
  result: "<the result the user expects>"
  wait:
    budget_p95_ms: 1000
    beyond_budget: "<what the user sees past the budget>"
continuity:
  preserve: [<context to keep: draft, scroll, filters, selection>]
  on_interrupt: "<what happens when the user is interrupted>"
  on_session_expiry: "<what happens when the session expires>"

# Reality
reality:
  consistency: "<optimistic, or wait for the server, and so on>"
  read_your_writes: true
  conflict_policy: "<what happens on a conflict>"
  idempotency: "<how a repeat counts once>"
  displays:                         # every number, status or success word this action changes (N4)
    - shows: "<the value or word on screen, and where>"
      source_of_truth: "<the one table, view, function or service it comes from>"
side_effects:
  - "<every hidden side effect, and whether the user sees it before acting>"

# Failure and recovery
failures:
  - case: <kind of failure>
    user_sees: "<what the user sees>"
    recovery: retry | reauth | edit_input | contact | none_needed
    next_step: "<the next step offered>"
reversibility:
  level: r0 | r1 | r2
  undo: "<how to undo, and for how long>"
absence:
  not_loaded: "<how not-yet-loaded looks>"
  empty: "<how empty looks, and its next step>"
  failed: "<how a failed load looks>"
  forbidden: "<how no-permission looks>"

# Words
language:
  terms:
    <internal term>: "<word shown to the user>"
  units: "<currency, units>"
  formats: "<date and number formats>"

# Body and habit
body:
  primary_target_min_pt: 44
  one_hand_reachable: true
habit:
  stable_elements: [<elements whose position or behaviour is promised not to change>]
  change_policy: "<how changes to them are announced and phased in>"

# Others
others:
  actor_visible: true
  actor_types: [human, ai, system]
  ai_actions:
    explain: "<how the user sees what the AI did>"
    undo: "<how to undo it>"

# How it should end, and what is at stake
ending:
  feel: "<how the user should feel when it is done: relieved, finished, sure of the next step>"
values:
  stakeholders: [<users, reporters, owners, third parties>]
  at_stake: [<privacy, autonomy, fairness, trust>]

# Who this design assumes
assumptions:
  user: "<the user this design has in mind>"
  script: "<what this UI makes the user do>"
  excluded: "<who falls outside it: one-handed use, visitors abroad, first-time users>"

# Seams the user judges by
seams:
  - what: "<a boundary shown on purpose: syncing, offline, last checked, how much evidence the AI has>"
    why: "<what the user can decide by seeing it>"

# Repair path (see EXPERIENCE-LENSES.md, Repair)
repair:
  preferred_path: self_in_place | guided | fallback | auto | agent_fix | owner_fix | escalation
  visibility: silent | acknowledged | narrated
  notify_reporter: true

# Obligations per layer, derived from the lines above
obligations:
  fe: []
  api: []
  be: []
  db: []

# Signals that prove the contract holds
telemetry:
  - "<metric>"

# What gets better, and what is lost
amplifies: []
reduces: []
```

## Field notes

- `relation`: embodiment (input, camera, editor), hermeneutic (dashboards, totals, maps), alterity (AI assistants, automated fixes), background (sync, notifications, backups).
- `expectation.wait`: past 1 s show progress or a skeleton; past 10 s move the work to the background and notify when done.
- `reality.idempotency`: a client-generated UUID or an idempotency key, backed by a unique constraint.
- `reality.displays`: one row per number, status or success word the action changes. `shows` says what and where; `source_of_truth` names the one table, view, function or service it comes from. Write `displays: "n/a: <reason>"` when the action shows nothing. This field is this pack's addition to Mushi Mushi's template; the linter in `scripts/lint-experience-contract.mjs` requires it.
- `failures[].recovery`: one of retry, reauth, edit_input, contact, none_needed. The same value goes in the API error body.
- `reversibility.level`: r0 undo on the spot; r1 reversible with effort; r2 irreversible (money, data loss, something sent outside).
- `absence`: not loaded, empty, failed and forbidden must look different. The API keeps them apart too: `200` with `items: []` for empty, an error body for failed, `403` for forbidden.
- `repair.preferred_path`: prefer the highest step that works (prevent, self_in_place, guided, fallback, auto, agent_fix or owner_fix, escalation). Tell the reporter "fixed" only after the fix is confirmed live.
- `obligations.db` defaults: idempotent create, soft delete (`deleted_at`), `created_by` / `updated_by` / `actor_type`, money as integer minor units, `timestamptz`, a defined meaning for each `NULL`.

Two filled examples (an offline expense entry and dispatching an AI fix): https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-CONTRACT.md
