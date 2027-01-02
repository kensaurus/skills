---
name: audit-performance
description: >
  Audit and fix runtime performance (Core Web Vitals, load priority). Use when
  "slow page", "LCP/INP/CLS", "fetchpriority", "long tasks", or "bfcache". JS
  payload → audit-bundle-size. Instant nav → enhance-web-instant-nav. Load
  limits → test-load.
license: MIT
effort: high
---

# Performance audit

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Asked why, or to report: change nothing. Asked to fix: change only
what the measurement blames, and measure again.

## Checks before you name the cause

1. **Measure the slow thing itself**, with data as large as theirs. Time the parts, not
   only the whole. A number from before and a number from after, or say there is none.
2. **Count, don't only time.** How often is the file read, the query sent, the component
   drawn, for one action? One per row is the usual answer.
3. **What grows?** Say how it behaves at ten times the data, and where it stops working.
4. **The next one.** With the main cause gone, what is the slowest part then?
5. **Who else waits?** Synchronous work, a lock or a full pool that holds up everyone.
6. **Is it needed at all?** Rows nobody looks at, fields nobody shows, work at start-up
   that could wait.
7. **A cache is the last answer.** Say when it goes stale, and who clears it.

Databases: `EXPLAIN ANALYZE` on the real query. Production numbers from Sentry or what
the project uses come before lab numbers. Web pages (LCP, INP, CLS, images, fonts):
[references/web-checklist.md](references/web-checklist.md) and
[references/loading-priority-2026.md](references/loading-priority-2026.md). JavaScript
size: `audit-bundle-size`. Breaking point: `test-load`.

## The answer

The cause in the first sentence, with its number. Then `file:line`, how it grows, and
the smallest fix with what it should bring. Other slow parts: only if the person would
feel them, one line each. Leave out the checks above and general advice. Delete what you
made to measure.

## Worked example

> The users page takes 2.3 s because it asks the database once per user: 400 queries
> (`app/api/users/route.ts:31`). One query with a join takes 40 ms on the same data.

## Self-critique

- The cause has a number that was measured here, or says it was only read in code
- No advice that the measurement does not support
