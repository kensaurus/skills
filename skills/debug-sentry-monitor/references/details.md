
## Contents

- Step 9: Summary Report
- Sentry Monitor Report — [Project Name]
- Decision Tree: Is This Noise or a Bug?

### 8b. Monitoring Coverage Audit

Check what IS and IS NOT being monitored:

**Error Monitoring:**
- [ ] Global error handler configured (browser: `window.onerror`; Node: `process.on('unhandledRejection')`)
- [ ] Error boundaries catch all component trees (React) / global error handler (Vue/Angular)
- [ ] API error responses are captured with context
- [ ] Background job/worker errors are captured

**Performance Monitoring:**
- [ ] `tracesSampleRate > 0` (performance monitoring is ON)
- [ ] Key transactions instrumented (API routes, DB queries, external calls)
- [ ] Web Vitals being reported (LCP, INP, CLS)
- [ ] Custom spans for business-critical operations

**Session Replay:**
- [ ] Replay SDK installed and configured
- [ ] `replaysOnErrorSampleRate` set to 1.0 (capture replays when errors occur)
- [ ] Privacy masking configured appropriately

**Contextual Data:**
- [ ] User identity set (`Sentry.setUser()` after auth)
- [ ] Custom tags for business context (feature flags, plan tier, locale)
- [ ] Breadcrumbs rich enough (not just defaults — custom breadcrumbs for key user actions)
- [ ] Structured context (`Sentry.setContext()`) for debugging

**Source Maps:**
- [ ] Source maps uploaded during build (check for `@sentry/webpack-plugin`, `@sentry/cli`, or framework-specific upload)
- [ ] Verify stacktraces in Sentry show original source, not minified code
- [ ] `.sentryclirc` or auth token configured for uploads

### 8c. Research Current Best Practices

Search for the latest Sentry recommendations for the detected framework:

Use whatever search or fetch tool you have. If none works, go on from the code and the installed packages' own docs, and say so in one line.

Search: `<FRAMEWORK> sentry best practices configuration <current year>`

Scrape the Sentry official docs for the framework:

Read: https://docs.sentry.io/platforms/<platform>/

Platform paths: `javascript/guides/nextjs`, `javascript/guides/react`, `javascript/guides/vue`, `javascript/guides/node`, `python/integrations/django`, `python/integrations/flask`, `go`, `java/guides/spring-boot`, `ruby/guides/rails`.

### 8d. Alerting Audit

Check if alert rules exist and are useful:
- Are there alerts for error spikes? (e.g., >10x normal rate in 5 min)
- Are there alerts for new issue types?
- Are there alerts for regression (previously resolved issue re-opening)?
- Are there alerts for performance degradation (p95 response time)?

Recommend alert rules if none exist.

---

## Step 9: Summary Report

Output this report after all work is complete:

```markdown
## Sentry Monitor Report — [Project Name]

### Findings, worst first
For each: what is wrong, `file:line`, what it causes, the fix, and whether it is done.
For a bug: what happened, why that state was possible, and the other callers checked.

### Issues changed in Sentry
| Issue ID | Title | Root cause | Status |
|----------|-------|------------|--------|

### Setup gaps
Settings, blind spots, alerts (with thresholds) and source maps: only what is missing,
with the change to make.

### Needs you
- [what cannot be fixed or checked from here, and why]
```

Leave out sections with nothing in them. Mention Seer only where its answer changed the
fix.

---

## Decision Tree: Is This Noise or a Bug?

```
1. Does the stacktrace contain ANY frame from your app code?
   YES → likely a Bug, go to 2
   NO  → likely Noise, go to 5

2. Does the error reference a variable, function, or component YOU wrote?
   YES → Code Bug (proceed to Root Cause Analysis)
   NO  → go to 3

3. Is the error triggered by a user action in your app?
   YES → Code Bug or Data Bug (your code should handle this)
   NO  → go to 4

4. Does the error only happen in specific browsers/OS or with specific extensions?
   YES → likely Noise (browser/extension incompatibility)
   NO  → treat as Code Bug to be safe

5. Is the error from a browser extension, ad blocker, or third-party script?
   YES → Noise (add to ignoreErrors)
   NO  → go to 6

6. Is the error a known framework issue (React hydration, HMR, chunk loading)?
   YES → Noise (add framework-specific filter)
   NO  → treat as Code Bug to be safe (investigate before filtering)
```
