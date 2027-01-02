---
description: "Inventory parked work into one living BACKLOG.md — regenerate and diff, do not implement"
argument-hint: "[optional path to an existing BACKLOG.md]"
disable-model-invocation: true
---

# Housekeep Backlog

Run the **`housekeep-backlog`** skill: scan the repo for unfinished
plans, deferred phases, TODO/FIXME markers, skipped tests, and open
audit findings; dedup; write or regenerate `docs/BACKLOG.md` with stable
`BL-` IDs and a new/done/stale diff.

Inventories only: it does not do the work. One change that must reach every
file is `burndown-full`. Decisions belong in a decision record. Flag debt stays on
`workflow-feature-flag`.

The full playbook lives in the **`housekeep-backlog`** skill.
