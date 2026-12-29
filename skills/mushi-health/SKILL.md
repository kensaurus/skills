---
name: mushi-health
description: >-
  Pass/fail health check across every Mushi Mushi pipeline component — CLI
  credentials, API reachability, edge functions, BYOK key pool, QA cron.
  Use when "is mushi working", "mushi health check", "check mushi pipeline",
  "mushi deploy check", "pipeline not responding", or right after setup.
license: MIT
disable-model-invocation: true
effort: low
---

# Mushi Health Check

**Degree of freedom: MIXED.** First-red diagnosis `[HIGH freedom]`;
Steps 1–6 in order `[LOW freedom — run exactly]`. A check, not a repair: change
nothing until the user says yes.

## How to reason

1. Observe: `doctor`, `deploy check`, keys, logs, cron — in that order
2. Interpret: first red is root vs downstream symptom
3. Classify: creds / functions-down / keys / logs / cron-missing
4. Severity: paused project or invalid API key outranks a quiet QA cron on a new project

## Worked example

> **Observe:** `mushi doctor` OK; `mushi deploy check` prints `Health: OK (200)`; function logs show `qa-story-runner` errors; `qa_story_runs` empty for 2h.
> **Interpret:** first red is the runner; empty cron is downstream.
> **Classify:** function-down — quote the log lines for `qa-story-runner`; do not suggest new keys yet.
> **Verify:** finish the other steps, mark what you could not reach `not checked`, and offer the fix as a command.

## Self-critique before reporting

- Complete: every check I could reach ran, also after a ❌
- Evidence: each row cites command output or a query, not memory
- Unknown is not healthy: a part I did not contact says `not checked` and why
- Nothing changed: no login, key, test run or migration without a yes
- Right owner: e2e loop proof → `mushi-integration`; targeted diagnosis → `diagnose_setup`

Run every check you can reach, even after a ❌. Mark a part you could not reach
`not checked` with the reason, never ✅. Change nothing: no login, key, test run or
migration. List each fix as a command and ask first. With no credentials, still do
what needs none: the installed version, the config, and the code that calls Mushi.

## Component map

| # | Component | How to check |
|---|-----------|-------------|
| 1 | CLI credentials | `mushi doctor` |
| 2 | API | `mushi deploy check` |
| 3 | Project overview | `mushi status` |
| 4 | BYOK key pool | `mushi keys list` or MCP `list_byok_keys` |
| 5 | Supabase logs | Supabase MCP `query_logs` |
| 6 | QA cron running | DB query on `qa_story_runs` |

---

## Step 1 — CLI credentials  [LOW freedom — run exactly]

```bash
mushi doctor
```

Every line should be OK. Copy the real lines into the report.

**Fix if red (ask first):** re-run `mushi login --api-key mushi_... --endpoint https://<ref>.supabase.co/functions/v1/api --project-id <pid>`.

---

## Step 2 — API  [LOW freedom — run exactly]

```bash
mushi deploy check
```

Calls only the `api` function's `/health` and prints one `Health: OK (200)` line. It
says nothing about the other functions: mark each one `not checked` unless its Step 5
logs show a recent successful call.

---

## Step 3 — Project overview  [LOW freedom — run exactly]

```bash
mushi status
```

Confirm:
- Report count is non-zero (or expected zero for a brand-new project).

It does not print billing or the autofix agent: mark those `not checked`, or read them
in the Mushi console.

---

## Step 4 — BYOK key pool  [LOW freedom — run exactly]

Via CLI:

```bash
mushi keys list
```

Via MCP (if the Mushi MCP server is active in Cursor):

```
list_byok_keys(projectId)
```

**Healthy:** at least one `anthropic` key with `status=active`, at least one `firecrawl` key with `status=active`.

**Fix (ask first, it changes the live key pool):** the user runs it with the key in
`MUSHI_BYOK_KEY`, so it never lands in shell history or in this chat:

```bash
mushi keys add --provider anthropic --label "primary" --priority 100
```

---

## Step 5 — Supabase edge function logs  [LOW freedom — run exactly]

Use the Supabase MCP (requires `SUPABASE_ACCESS_TOKEN` in MCP config):

```
query_logs(sql: "select timestamp, log_attributes['function_id'] as function_id, log_attributes['level'] as level, event_message from logs where source = 'function_logs' order by timestamp desc limit 100", iso_timestamp_start: "<ISO 8601, 15 min ago>")
```

`function_logs` holds console output from inside each function;
`function_edge_logs` holds the invocations and their status codes.
`function_id` is the `id` that `list_edge_functions` returns for each slug.
Look for `ERROR` lines in the last 15 minutes, especially from these
**Mushi edge functions** (not pack skills):
- `story-mapper` — Firecrawl timeout or Claude quota
- `test-gen-from-story` — LLM key exhausted
- `pdca-runner` — failed PDCA cycle
- `qa-story-runner` — Browserbase quota or Firecrawl error

Without the Supabase MCP, the user can open the function's Logs tab in the Supabase
dashboard. If nobody can, mark the functions `not checked`.

---

## Step 6 — QA cron running  [LOW freedom — run exactly]

Verify scheduled tests are executing (requires Supabase MCP):

```sql
SELECT status, COUNT(*) 
FROM qa_story_runs 
WHERE created_at > NOW() - INTERVAL '2 hours'
GROUP BY status;
```

**Healthy output:** at least one `passed` or `failed` row in the last 2 hours, if an
enabled story is due in that time. `failed` means the cron works but the app's test
failed. Only `error`, `timeout` or `skipped` rows: ❌.

If `qa_story_runs` is empty:
1. Confirm at least one story has `enabled = true` and `approval_status = 'approved'`.
2. Confirm the pg_cron job is registered: `SELECT jobname, schedule FROM cron.job WHERE jobname = 'qa-story-runner-tick';`
3. Offer a manual run, `mushi tdd run <qa-story-id>`. It queues a real test run, so ask first.

---

## Pass/Fail Summary Template  [LOW freedom — do not skip]

After running all steps, record results:

| Component | Status | Notes |
|-----------|--------|-------|
| CLI credentials | ✅ / ❌ / not checked | |
| API | ✅ / ❌ / not checked | Status and latency |
| Other edge functions | ✅ / ❌ / not checked | Which ones, from which log lines? |
| Project overview | ✅ / ❌ / not checked | Billing ok? |
| BYOK key pool | ✅ / ❌ / not checked | Missing providers? |
| Supabase logs | ✅ / ❌ / not checked | Any ERRORs? |
| QA cron | ✅ / ❌ / not checked | Last run at? |

Healthy only if every row is ✅. With any `not checked` row, say which parts are unknown.  
If any ❌ → run the mushi MCP `diagnose_setup` tool for targeted diagnosis when the Mushi MCP server is connected. Without that server, run `mushi doctor` and follow `debug-error` on the failing component.

This pack does not bundle the Mushi server. If it is missing, give the user the line for their editor; both sign in through the browser, with no key to paste:

- Claude Code: `/plugin marketplace add kensaurus/mushi-mushi`, then `/plugin install mushi-debugger@mushi-mushi`. Then `/mcp`, pick `mushi` and sign in
- Cursor: [add Mushi in one click](https://cursor.com/en/install-mcp?name=mushi&config=eyJ1cmwiOiJodHRwczovL2tlbnNhdXIudXMvbXVzaGktbXVzaGkvaG9zdGVkLW1jcC8ifQ%3D%3D)
- Another editor: pick it on [Mushi's Connect page](https://kensaur.us/mushi-mushi/docs/connect)

---

## Common causes of all-red  [HIGH freedom]

| Symptom | Likely cause | Fix |
|---------|-------------|-----|
| `mushi doctor` can't reach endpoint | Wrong `MUSHI_API_ENDPOINT` in `~/.mushirc` | Re-run `mushi login --endpoint https://...` |
| API ❌ and no function logs | Supabase project paused (free tier) | Restore the project in the Supabase dashboard |
| BYOK keys all `quota_exhausted` | Rate limits hit on all keys | Add a backup key for each provider (ask first) |
| QA cron never fires | pg_cron job missing | Report the missing `qa-story-runner-tick` job and ask before changing the database |
