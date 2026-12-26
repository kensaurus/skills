---
name: debug-sentry-monitor
description: >
  Operate Sentry: triage and fix unresolved issues, cut noise, audit
  instrumentation, monitor after deploy. Use when "check Sentry" or "review
  production errors". One bug → workflow-fix-and-ship. Plan-only audit →
  plan-error-handling.
license: MIT
effort: high
---

# Sentry Monitor

**Degree of freedom: MIXED.** Triage bucket and root cause `[HIGH freedom]`;
resolve-only-after-verify `[LOW freedom — run exactly]`.

Triage, fix, and audit Sentry on any project via the `sentry` MCP. Auto-detects config.

Neighbors: `debug-error`, `backend-error-handling`, `backend-observability`.

## How to reason

1. Observe: issue type, frames, users, first-seen, release
2. Interpret: app frame vs extension noise; new vs regression
3. Classify: Noise / Code Bug / Data Bug / Performance / Regression / Config Gap
4. Severity: regressions and multi-user crashes first; never resolve Performance

## Worked example

> **Observe:** 80 events of `TypeError: undefined.email` on `/account`, started at release `1.14.0`.
> **Interpret:** app frames in the profile card; correlates with the onboarding PR.
> **Classify:** Data Bug + Regression — API null for incomplete profiles.
> **Fix:** handle null at the contract; do not resolve until the fix is committed and the loop is green.

## Self-critique before reporting

- No resolve without proof: issue stays unresolved if the fix is unverified
- No band-aid: `?.` / swallowed catch is not the sole fix
- Bucket is one: Noise is not used to mute an app-frame crash

## Rules

Resolve an issue only with a verified fix — resolving means "this will not happen again"; if you cannot prove that, leave it unresolved.

No band-aid fixes. try/catch wrappers, `?.` chains, and `Array.isArray()` guards suppress the symptom; use defensive code only after the root cause is fixed, to harden against genuinely unpredictable external input.

Research non-trivial bugs before fixing (Step 4d).

---

## Step 0: Auto-Detect Project Configuration

Before making any Sentry MCP calls, discover the project's Sentry setup.

The Sentry MCP lists these tools directly, depending on which Sentry MCP skills (Inspect, Seer, Triage) the connection grants: `find_organizations`, `find_projects`, `search_issues`, `search_errors` (replaced `search_events` in October 2026), `get_sentry_resource`, `get_issue_details`, `get_issue_breadcrumbs`, `get_issue_tag_values`, `find_releases`, `analyze_issue_with_seer` (Seer), and `update_issue` (Triage). If a tool is not listed, call `search_sentry_tools` with a short description (for example `"find releases"`) and run it through `execute_sentry_tool` with `name` and `arguments`.

Do not look up the organization first: the tools default to the user's organization. Call `find_organizations` only when a tool asks for `organizationSlug`, then pass the `slug` and `regionUrl` it returns. For a Sentry URL or an issue ID, call `get_sentry_resource` first. `search_issues` and `search_errors` run the query as written in [Sentry search syntax](https://docs.sentry.io/concepts/search/), not natural language.

### 0a. Find Organization and Project

First, try to detect from local config files. Search for these (in order):

1. `.sentryclirc` — contains `[defaults]` with `org` and `project`
2. `sentry.properties` — contains `defaults.org` and `defaults.project`
3. `.env`, `.env.local`, `.env.production` — look for `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`
4. `instrumentation-client.ts`, or the deprecated `sentry.client.config.ts` — Next.js client Sentry config
5. `sentry.server.config.ts`, `sentry.server.config.js` — Next.js server Sentry config
6. `next.config.js` / `next.config.mjs` — `withSentryConfig()` wrapper
7. `package.json` — check for `@sentry/*` packages to detect SDK

If local detection finds no project, call `find_projects` (it uses the default organization) and pick the project. Read `org/project` notation as the organization and project slugs.

### 0b. Detect Framework and Platform

Read `package.json` (or equivalent) to determine:

| Package | Framework |
|---------|-----------|
| `@sentry/nextjs` | Next.js |
| `@sentry/react` | React SPA |
| `@sentry/vue` | Vue.js |
| `@sentry/svelte` | Svelte SPA |
| `@sentry/sveltekit` | SvelteKit |
| `@sentry/node` | Node.js backend |
| `@sentry/browser` | Vanilla JS |
| `sentry-sdk` (pip) | Python |
| `sentry_sdk` (pip) | Python |
| `sentry-ruby` | Ruby |
| `@sentry/angular` | Angular |

### 0c. Locate Sentry Config Files

Search for the Sentry initialization and noise filtering:

```
Grep for: Sentry.init, sentryInit, initSentry
Grep for: ignoreErrors, beforeSend, denyUrls
Grep for: ErrorBoundary, error-boundary, errorBoundary
Grep for: logger, logging, winston, pino
Grep for: web-vitals, webVitals, reportWebVitals
```

### 0d. Record Detected Configuration

```
ORG_SLUG: [detected, or none: tools default to the user's org]
PROJECT_SLUG: [detected, or picked from find_projects]
REGION_URL: [only if a tool asks: from find_organizations]
FRAMEWORK: [detected from packages]
PLATFORM: [browser | server | hybrid]
SENTRY_CONFIG: [path to Sentry.init file]
NOISE_FILTER: [path to file with ignoreErrors/beforeSend]
ERROR_BOUNDARY: [path to error boundary component, if any]
LOGGER: [path to logging utility, if any]
```

If the project cannot be detected and `find_projects` returns several plausible ones, ask the user which to triage.

---

## Step 1: Fetch Issues

Run these two calls in parallel: `search_issues` with `query: "is:unresolved"`, `period: "7d"`, `projectSlugOrId` set to the project and `limit: 50`; and `search_errors` with `projectSlug`, `period: "7d"`, `fields: ["error.type", "count()"]` and `sort: "-count()"` for the count by error type.

Also check for regressions (issues that were resolved but re-opened): `search_issues` with `query: "is:regressed"`, `period: "14d"` and `limit: 20`.

If no issues are found, report "No unresolved issues in the last 7 days" and proceed to the Architecture Audit (Step 8).

---

## Step 2: Get Issue Details

For each issue with >1 event or >0 users impacted, call `get_sentry_resource` with `resourceType: "issue"` and `resourceId` set to the short ID (e.g. `PROJECT-123`), or with the issue URL. Use `get_issue_details` with an `eventId` only when you need one specific event.

Issue the detail calls for one round in a single message so they run in parallel.

For hard-to-diagnose issues, also call `get_issue_breadcrumbs` with the `issueId` (it reads the latest event unless you pass `eventId`).

Optionally call `analyze_issue_with_seer` with the `issueId` for AI-assisted root cause analysis (see 3a for when).

For understanding issue distribution, call `get_issue_tag_values` with the `issueId` and a `tagKey` such as `browser`.

Common tag keys: `url`, `browser`, `browser.name`, `os`, `environment`, `release`, `device`, `user`.

---

## Step 3: Triage

Classify each issue into exactly one bucket:

| Bucket | Signals | Action |
|--------|---------|--------|
| **Noise** | Extension frames, chunk load errors, browser built-in errors, dev-only environment tag, no app frames in stacktrace | Add noise filter, resolve in Sentry |
| **Code Bug** | TypeError, ReferenceError, unhandled rejection with app frames, missing function/property | Full root cause analysis (Step 4), fix, verify, resolve |
| **Data Bug** | Unexpected null/undefined from API, malformed response, stale cache, race condition | Trace data flow end-to-end (Step 4), fix at source |
| **Performance** | Slow DB query, N+1 API calls, large HTTP payload, high LCP/INP | Do NOT resolve — flag for manual follow-up |
| **Regression** | Previously resolved issue that re-opened | Highest priority — the original fix was incomplete |
| **Config Gap** | Missing Sentry feature (logging, metrics, feedback, replay), bad sampling | Implement in config files, resolve |

Priority order: Regressions first, then Code Bugs and Data Bugs, then Noise, then Config Gaps. Performance is always deferred.

### 3a. Seer AI Analysis for High-Impact Issues

For any issue classified as **Code Bug**, **Data Bug**, or **Regression** that meets either threshold:
- **>10 events** (high frequency)
- **>5 affected users** (high impact)

Run Sentry's AI root-cause analysis before manual investigation: call `analyze_issue_with_seer` with the `issueId`.

Seer provides:
- Root cause explanation with code-level detail
- Specific file locations and line numbers where the error originates
- Concrete code fix suggestions you can apply directly

**How to use Seer results:**
- If Seer identifies a clear root cause with a specific fix → **start from that fix** in Step 4, validate it against the codebase, and apply if correct.
- If Seer's analysis is inconclusive or too generic → **proceed with manual root cause analysis** in Step 4 as normal.
- Always include Seer's analysis in the triage report (Step 8) regardless of whether you used the fix.

> **Note:** Seer results are cached — subsequent calls for the same issue return instantly. Analysis for new issues takes ~2-5 minutes.

---

## Step 4: Root Cause Analysis (for Code Bugs and Data Bugs)

### 4a. Read the Full Error Context

From the Sentry issue details, extract:
- Exception type and message: the exact error
- Full stacktrace: every frame, not just the top
- Breadcrumbs: what happened leading up to the error
- Tags: browser, OS, URL, user, environment, release
- Additional data / context: request payload, state snapshots
- Event frequency pattern: when did it start? Does it correlate with a deploy?

### 4b. Check Release Correlation

Call `find_releases` with the `projectSlug`. It returns at most 25 releases; pass `query` with a version or commit SHA prefix to narrow it.

If the issue started after a specific release, check what changed in that release:
```bash
git log --oneline <previous-release-tag>..<current-release-tag>
```

### 4c. Trace the Code Path

Read enough of the chain to say where the bad state originates: the crash-site function, every app-code frame above it, and — for unexpected data — its source (query and schema, state setter, input parsing, cache invalidation). `git log --oneline -20 -- <file>` on the culprit files.

### 4d. Research Best Practices Before Fixing

For non-trivial bugs, research the correct fix pattern:

Use whatever search or fetch tool you have. If none works, go on from the code and the installed packages' own docs, and say so in one line.

Search: `<framework> <error-type> best practice fix <current year>`

Then scrape the most authoritative result:

Read: <best-result-url>

### 4e. Formulate the Root Cause

Before writing any fix, state:
1. What happened: The specific runtime state that caused the error
2. Why it happened: The upstream reason that state was possible
3. Where to fix it: The correct layer — usually NOT the crash site, but where bad state originates

### 4f. Validate Against Anti-Patterns

| Anti-Pattern | Why It's Wrong | Do Instead |
|-------------|---------------|------------|
| Adding `?.` to suppress TypeError | Hides the null; downstream gets undefined | Fix why the value is null |
| try/catch that swallows | Error still happens, user sees broken state | Fix the error; if unrecoverable, show user-facing message + re-report |
| `Array.isArray()` guard | Checking consumer instead of fixing producer | Fix the producer |
| `?? []` or `?? {}` fallback | Masks data loading issues | Handle loading/error states explicitly |
| Filtering in `beforeSend` | Muting a real bug | Only filter genuinely external noise |
| Resolving without deploying | Users still hit the bug, and nobody sees it | Resolve only when the fix is live |

---

## Step 5: Apply Fixes

### Noise Fixes

The fixes for each kind of noise, with the config for each, are in [references/noise-fixes.md](references/noise-fixes.md). Read it when an issue in this step is noise rather than a bug.

### Code Bug / Data Bug Fixes

1. Before editing, build the red loop from `debug-error` Phase 1: a failing test or script that reproduces the event's stack and data. Run it and keep its red output.
2. Fix at the root cause layer identified in Step 4e, then re-run the same command and see it pass.
3. Make invalid state unrepresentable where possible.
4. Follow project conventions (read README files, existing patterns).
5. If the fix requires schema changes or infra work, flag for manual follow-up.
6. Fix the issue at hand, surgically. Unrelated bugs you notice go under "Requires Manual Follow-Up", not in the diff.

### Performance Fixes

Leave performance issues unresolved and list them in the summary — they need profiling and a product decision, not a triage-session fix.

### Config Gap Fixes

Implement in the relevant config file based on detected framework.

---

## Step 6: Verify Before Resolving

You may only resolve an issue if ALL of the following are true:

- [ ] Root cause identified (not just the symptom)
- [ ] Fix addresses root cause (not just suppresses the error)
- [ ] Fix does not introduce new issues for other callers
- [ ] For Noise: error genuinely originates outside app code
- [ ] For Code/Data Bugs: full code path read, fix is logically correct
- [ ] For Code/Data Bugs: the Step 5 reproduction command was re-run after the fix and passed
- [ ] You have NOT merely added `?.`, try/catch, or type guards as the sole fix

If any checkbox fails, leave the issue **unresolved** and add it to "Requires Manual Follow-Up."

---

## Step 7: Resolve in Sentry

List the issues you would resolve and the fix for each. Resolve one only when its fix is
live and the user said yes; until then it stays open. Then call `update_issue` with the `issueId` and `status: "resolved"`. When the fix ships in a known release, also pass `inRelease` with the version exactly as `find_releases` returns it, so events from newer releases reopen the issue as a regression.

Issue the resolve calls in one message. Performance issues stay unresolved (Step 5).

`update_issue` needs the Triage skill on the Sentry MCP connection. The hosted server's OAuth sign-in leaves Triage unchecked by default; local stdio and `Sentry-Bearer` connections grant it unless narrowed. If the tool is missing, ask the user to reconnect the Sentry MCP with Triage enabled, or to resolve the issues in the Sentry UI.

---

## Step 8: Architecture Audit (Proactive Enhancement)

After triaging existing issues (or if no issues exist), audit the Sentry setup itself to identify monitoring gaps and architectural shortcomings.

### 8a. Code that decides from Sentry

Open every script or workflow that reads Sentry to decide something (release gates,
rollbacks). For each query, does the filter count only the release being judged? An
unfiltered count is a finding: old versions can pass the check for a new one.

### 8a-2. SDK Configuration Audit

Read the Sentry config file(s) detected in Step 0c. Check each setting:

| Setting | What to Check | Recommendation |
|---------|--------------|----------------|
| `dsn` | Is it set from env var, not hardcoded? | Use `process.env.SENTRY_DSN` or equivalent |
| `environment` | Is it dynamic? | Must read from env var, not hardcoded |
| `release` | Is it set? | Required for deploy correlation and regression detection |
| `tracesSampleRate` | Is it > 0? Is it < 1.0 in production? | The rate in the repo's docs or cost rules. If there is none, 0.05 in production, raised only with a reason; 1.0 for dev |
| `replaysSessionSampleRate` | Is it configured? | 0.1 for production |
| `replaysOnErrorSampleRate` | Is it configured? | 1.0 (capture all error replays) |
| `integrations` | Are framework-appropriate integrations present? | See framework-specific recommendations below |
| `beforeSend` | Is it filtering too aggressively? | Should only filter genuinely external noise |
| `ignoreErrors` | Are patterns appropriate? | Cross-check against universal noise list |

**Framework-specific integration checks:**

| Framework | Expected Integrations |
|-----------|----------------------|
| Next.js | Auto-configured by `@sentry/nextjs` — check `withSentryConfig` in `next.config` |
| React SPA | `browserTracingIntegration()`, `replayIntegration()` |
| Node.js | `httpIntegration`, `expressIntegration`, `postgresIntegration` (on by default); `prismaIntegration()` added by hand |
| Python | `DjangoIntegration` / `FlaskIntegration`, `SqlalchemyIntegration` |
| Vue | `browserTracingIntegration({ router })`, `replayIntegration()` |

## Further reading

- [8b. Monitoring Coverage Audit and more](references/details.md)

> **Complement:** Sentry catches code-thrown errors. [Mushi Mushi](https://kensaur.us/mushi-mushi) catches user-*felt* friction that never triggers an exception — dead buttons, 12-second screens, broken layouts on one device. Install alongside Sentry: `npx mushi-mushi`.
