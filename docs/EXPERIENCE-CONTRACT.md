# Experience contracts

An experience contract writes down what one key user action promises, then derives what the frontend, API, backend and database must each do to keep that promise. The codes in [EXPERIENCE-LENSES.md](EXPERIENCE-LENSES.md) describe how an experience breaks; a contract is the design that keeps it from breaking.

The `design-experience-contract` skill writes contracts with this template.

The template follows Mushi Mushi's [`docs/experience/experience-contract.md`](https://github.com/kensaurus/mushi-mushi/blob/master/docs/experience/experience-contract.md) (kensaurus LLC, CC BY 4.0) and adds one field, `reality.displays`: each number, status or success word the action changes, with its single source of truth. Check a contract with `node skills/design-experience-contract/scripts/lint-experience-contract.mjs <file>`; CI lints the three blocks on this page.

## Contents

1. [When to write one](#when-to-write-one)
2. [Template](#template)
3. [Example: add an expense (offline sync)](#example-add-an-expense-offline-sync)
4. [Example: dispatch an AI fix](#example-dispatch-an-ai-fix)
5. [Data rules](#data-rules)
6. [Common error shape](#common-error-shape)
7. [Four states](#four-states)

## When to write one

- When designing a new feature: after the PRD, before implementation.
- For the core actions of the main journeys: usually five to ten per app.
- After the fact, when two or more reports of `reg`, `dup` or `dead` land on the same action.

## Template

Save it as `experience-contracts/<domain>.<action>.yaml`. Every obligation at the end must trace to a line above it.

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

## Example: add an expense (offline sync)

A household budget app where entries save on the device first and sync in the background.

```yaml
contract_version: 1
action: expense.create
title: Add an expense
intent: "Record what I just spent, right away, so the balance stays right later"
journey: daily-logging
user_stage: [novice, expert]
relation: embodiment

expectation:
  ack:
    within_ms: 100
    form: "Save button pressed state, then the row appears at the top of the list (optimistic)"
  result: "The row is at the top, and this month's total and the balance update at once"
  wait:
    budget_p95_ms: 300
    beyond_budget: "Saving on the device is instant. Sync runs in the background; unsynced rows carry a small syncing mark"
continuity:
  preserve: [amount and note being typed, list scroll position, selected month]
  on_interrupt: "Keep the half-typed entry on the device when the app goes to the background"
  on_session_expiry: "Restore the half-typed entry after signing in again"

reality:
  consistency: "Local first: final on the device, synced to the server asynchronously"
  read_your_writes: true
  conflict_policy: "No last-write-wins on one record: keep both versions and let the user choose"
  idempotency: "A client-generated UUID is the primary key, so a resend still makes one row"
  displays:
    - shows: "This month's total and the balance on the list header and the home screen"
      source_of_truth: "One function over the rows on the device (synced and unsynced alike), so both screens show the same sum"
    - shows: "The syncing mark on a row"
      source_of_truth: "The row's sync state in the device database, cleared only when the server confirms the UUID"
side_effects:
  - "A notice when the remaining budget drops below a threshold (only if enabled in settings)"

failures:
  - case: offline
    user_sees: "Saved on this device. It will sync when you are online"
    recovery: none_needed
    next_step: "Keep entering expenses"
  - case: sync rejected by server validation
    user_sees: "This expense could not sync: <reason in plain words>"
    recovery: edit_input
    next_step: "Tap the row to open the edit screen"
  - case: sync conflict
    user_sees: "This expense was changed on another device. Which version do you want to keep?"
    recovery: edit_input
    next_step: "Show both versions side by side"
reversibility:
  level: r0
  undo: "Undo shown for 10 seconds after adding; after that, soft delete keeps it in the bin for 30 days"
absence:
  not_loaded: "Skeleton rows"
  empty: "No expenses yet. Add your first one with the button at the bottom right"
  failed: "Could not load. Showing what is saved on this device"
  forbidden: "(not applicable)"

language:
  terms:
    transaction: "expense"
    category_id: "category"
    sync_pending: "waiting to sync"
  units: "Currency in whole units, no decimals where the currency has none"
  formats: "Local date format; amounts with thousands separators"

body:
  primary_target_min_pt: 44
  one_hand_reachable: true
habit:
  stable_elements: [position of the add button, the amount field getting focus first]
  change_policy: "Announce any change to these in the release notes and a first-run hint"

others:
  actor_visible: true
  actor_types: [human, system]
  ai_actions:
    explain: "(if auto-categorising) an 'auto' tag beside the category; tap for the reason"
    undo: "Tap the category to change it"

ending:
  feel: "Relief that it is recorded and no longer needs remembering"
values:
  stakeholders: [the user, family members who share the budget]
  at_stake: [accurate money records, privacy]
assumptions:
  user: "Someone recording with one hand right after paying"
  script: "Enter the amount; the category can wait"
  excluded: "People who use several currencies daily; people who enter a week at once"
seams:
  - what: "The small syncing mark on unsynced rows"
    why: "Shows that other family devices do not have the entry yet"
repair:
  preferred_path: self_in_place
  visibility: acknowledged
  notify_reporter: true

obligations:
  fe:
    - "Show the row within 100 ms of pressing save"
    - "Keep the half-typed entry on the device"
    - "Show unsynced, sync failed and conflict as three distinct row states"
    - "Show undo for 10 seconds"
  api:
    - "Create is idempotent on the client UUID"
    - "Validation errors use the common error shape with a recovery type"
  be:
    - "Detect sync conflicts and keep both versions"
    - "Record who created it and how (typed or automatic)"
  db:
    - "Primary key is the client-generated UUID"
    - "Soft delete through deleted_at"
    - "Has created_by, actor_type and updated_at"
    - "Amount stored as an integer in minor units"

telemetry:
  - "Save press to row shown (p95 <= 100 ms)"
  - "Sync failure rate, conflict count"
  - "Undo rate (a high rate hints at an expectation mismatch)"

amplifies: [speed of recording, confidence while offline]
reduces: [the guarantee of an instant match with the server (rows can wait to sync)]
```

## Example: dispatch an AI fix

A bug-tracking console where the owner asks an AI agent to open a fix pull request for a report.

```yaml
contract_version: 1
action: report.dispatch_fix
title: Ask for a fix
intent: "Get this bug fixed safely without digging into it myself"
journey: triage-to-fix
user_stage: [novice, intermediate]
relation: alterity

expectation:
  ack:
    within_ms: 100
    form: "Button pressed state, then 'Request received' in the timeline on the right"
  result: "A draft pull request within minutes, with a verdict from the reviewing AI"
  wait:
    budget_p95_ms: 300000
    beyond_budget: "Show the stage (reading code, writing the fix, reviewing). Notify on completion even after leaving the page"
continuity:
  preserve: [report list filters and scroll position]
  on_interrupt: "Work continues after the page closes; on return, show the current stage"

reality:
  consistency: "The request is confirmed by the server; status is pushed from the server"
  read_your_writes: true
  idempotency: "A second request for the same report joins the first and shows its progress"
  displays:
    - shows: "The stage in the timeline (reading code, writing the fix, reviewing, pull request opened)"
      source_of_truth: "The fix request row on the server, pushed to the page; never a timer on the page"
    - shows: "\"Fixed\" on the report"
      source_of_truth: "A production deploy that contains the merged fix, with the report's signal stopped; merged alone shows \"merged, checking it is live\""
side_effects:
  - "A draft pull request is opened on the code host (stated before dispatch)"
  - "Uses one unit of the plan's quota (stated before dispatch, with the amount left)"

failures:
  - case: code host connection expired
    user_sees: "The connection to your code host has expired"
    recovery: reauth
    next_step: "Reconnect button; the request resumes after reconnecting"
  - case: quota reached
    user_sees: "You have reached this month's limit"
    recovery: contact
    next_step: "Show the limit, the reset date, and how to change plan"
  - case: the AI could not produce a fix
    user_sees: "No automatic fix this time. Reason: <plain explanation>"
    recovery: none_needed
    next_step: "Copy the fix prompt and continue in your editor"
reversibility:
  level: r1
  undo: "Close the draft pull request from the console. A person always merges"
absence:
  not_loaded: "The timeline shows the stages as pending"
  empty: "No fix requested yet. Ask for a fix, or copy the fix prompt"
  failed: "Could not load the fix status. Retry button; the request itself keeps running"
  forbidden: "Only project owners can ask for a fix. Ask an owner"

language:
  terms:
    dispatch: "ask for a fix"
    fix_attempt: "fix request"
  units: "minutes for waits; quota as requests left this month"
  formats: "relative times (2 min ago), exact time on hover"

others:
  actor_visible: true
  actor_types: [human, ai]
  ai_actions:
    explain: "A timeline of the files the AI read, its hypotheses, what it changed, and the reviewer's verdict with reasons"
    undo: "Close the pull request, or dispute the verdict"

seams:
  - what: "The current stage, and how much evidence the reviewer had (reproduced or not)"
    why: "The owner decides whether to read the diff closely before merging"
repair:
  preferred_path: agent_fix
  visibility: narrated
  notify_reporter: true

obligations:
  fe: ["Stage display", "Side effects and quota shown before dispatch", "Timeline of AI actions"]
  api: ["Dispatch is idempotent", "Errors carry a recovery type"]
  be: ["Merge duplicate requests", "Emit an event per stage", "Detect expired connections and resume"]
  db: ["History of actor (human or ai) and stage per request"]

telemetry:
  - "Request to pull request time"
  - "Leave rate after requesting, and return rate from the notification"
  - "Share stopped by the reviewer, and what the person decided next"

amplifies: [speed to a fix, less investigation work]
reduces: [understanding of the code (the owner reads less of it)]
```

## Data rules

Defaults for every app, derived from the experience they protect. `audit-db-schema` and `design-api` check them.

1. Records users create can be created idempotently (client-generated UUID or an idempotency key).
2. Anything users can delete is soft-deleted by default (`deleted_at`).
3. Every mutable table records the actor: `created_by`, `updated_by`, `actor_type` (human, ai, system).
4. List endpoints never return `null`: empty is `[]`, failure is an error.
5. Money is an integer in minor currency units; timestamps carry a time zone (`timestamptz`).
6. Display names are separate from schema names (keep a glossary).
7. Whoever writes something can always read their own write.
8. State changes the user can see are an explicit state machine, with state names mapped to the user's words.

Also define what `NULL` means for each nullable column (unknown, not applicable, not yet set). An undefined `NULL` turns into an unframed absence on screen.

## Common error shape

Every API error carries a recovery type, so the frontend always has a next step to offer.

```json
{
  "error": {
    "code": "SYNC_VALIDATION_FAILED",
    "message_key": "errors.sync.validation_failed",
    "message": "Enter an amount",
    "recovery": "edit_input",
    "retry_after_s": null,
    "field": "amount",
    "trace_id": "abc123"
  }
}
```

| `recovery` | Meaning | Default frontend behaviour |
|:-----------|:--------|:---------------------------|
| `retry` | May succeed later | Retry button; retry automatically if `retry_after_s` is set |
| `reauth` | Sign-in needs refreshing | Re-authenticate, then resume the original action |
| `edit_input` | The input needs fixing | Focus the field and show the reason |
| `contact` | The user cannot fix it | A contact path that includes the `trace_id` |
| `none_needed` | Nothing for the user to do | Explain what happened |

Judge error handling by whether the user can recover, not by whether the error was caught.

## Four states

To avoid unframed absence, list and detail reads keep four states apart from API to UI:

| State | API | Frontend |
|:------|:----|:---------|
| Not loaded | (request in flight) | Skeleton |
| Empty | `200`, `items: []`, `total: 0` | What empty means, and a next step |
| Failed | `4xx` or `5xx` in the common error shape | What failed, and how to recover |
| Forbidden | `403` with `recovery: contact` or `reauth` | That access is missing, and how to get it |
