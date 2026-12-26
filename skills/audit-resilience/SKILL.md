---
name: audit-resilience
description: >
  Read-only production-resilience audit: timeouts, bounded retries, circuit
  breakers, idempotency, rate limits, graceful degradation, PII in logs. Use
  when "resilience audit" or "will this survive real traffic?".
license: MIT
effort: high
---

# audit-resilience — The "80% Problem" Non-Functional Audit

**Degree of freedom: MIXED** — Phases 1 and 4 `[HIGH freedom]`; Phase 0/2
surface greps `[LOW freedom — run exactly]`.

Agents nail the happy path (CRUD, passing tests) and silently skip what decides whether code
survives real traffic: a webhook with no idempotency key double-charges; a fetch with no
timeout hangs the request; a retry storm with no backoff takes down the dependency; PII lands
in plaintext logs. This audit finds those gaps before production does.

> **Read-only.** This skill inventories resilience gaps and hands each to the right fix skill.
> It does not change code.

Neighbors: `test-load`.

## How to reason

1. Observe: quote the call/mutation and whether timeout, retry+jitter, or idempotency key exists
2. Interpret: hang, retry storm, double-write, or silent catch?
3. Follow it to the end: after a timeout, a long outage and a partial result, what is stuck, lost, saved as complete, or done twice?
4. Severity: payment/webhook without idempotency, or no timeout on a live path = Critical

## Worked example

> **Observe:** `POST /api/webhooks/stripe` inserts a payment with no
> `Idempotency-Key` / dedupe (`app/api/webhooks/stripe/route.ts:44`);
> `fetch` to Stripe has no `signal` / timeout.
> **Interpret:** Stripe retry double-charges; a hung fetch exhausts the pool.
> **Classify:** idempotency Missing; timeout Missing.
> **Severity:** Critical.
> **Finding:** webhook | no idempotency + no timeout | Critical | `backend-patterns`

## Phase 0 — Detect the surfaces  [LOW freedom — run exactly]

```bash
# Outbound calls + clients
rg -n "fetch\(|axios|got\(|httpx|requests\.|HttpClient|ky\(" -g "*.{ts,tsx,js,py,go}" -l .
# Mutations / writes / external effects
rg -n "prisma\.|\.insert\(|\.update\(|\.delete\(|supabase\.|INSERT|UPDATE|DELETE" -g "*.{ts,py,sql}" -l .
# Webhooks / payments / queues
rg -n "webhook|stripe|paypal|queue|kafka|sqs|bull|cron|schedule" -g "*.{ts,tsx,js,py}" -l .
# Logging (for PII / audit-log review)
rg -n "console\.(log|error)|logger\.|logging\.|print\(" -g "*.{ts,tsx,js,py}" -c .
```

Record: HTTP clients, external services, mutation/webhook/payment paths, queue/cron jobs,
and the logging approach. If there are no external calls or mutations (pure static site /
library), note reduced applicability.

---

## Phase 1 — Trace the riskiest paths first  [HIGH freedom]

Pick the two or three paths where failure costs users most (money, their
recordings or entries, sign-in). Read each one end to end, from the trigger to
the stored result and back to the screen. For each, walk through one slow call,
one outage longer than the retry limit, and one half-finished result. Note who
makes the next attempt and what the user sees. These traces are the core of the
report; the matrix only catches what they missed.

Look up a library default (such as a built-in retry count) in its official docs
only when a finding depends on it.

---

## Phase 2 — Resilience matrix (per external call / mutation / endpoint)  [HIGH freedom; greps LOW]

Check the remaining surfaces against each row. Finding the keyword is not enough: confirm that the mechanism also recovers and that every caller uses it.

| Concern | What to check | Why it matters |
|---|---|---|
| **Timeout** | Every outbound call has an explicit timeout | No timeout = hung requests exhaust the pool |
| **Retry + backoff** | Transient failures retried with exponential backoff **+ jitter**, capped | Naive retries cause retry storms |
| **Circuit breaker** | Trips on repeated failure, and something still probes so it can close again | Prevents cascading failure |
| **Idempotency** | Writes/webhooks/payments use an idempotency key or dedupe | Prevents double-charge / double-write on retry |
| **Rate limiting** | Public/expensive endpoints are rate-limited per client | Prevents abuse and cost blowups |
| **Cancellation** | Long/aborted requests are cancellable (`AbortSignal`/context) | Frees resources on navigation/timeout |
| **Graceful degradation** | Fallback/empty/cached path when a dependency is down | App stays usable, not white-screen |
| **Partial results** | A result with failed pieces is marked partial and retried, never cached as complete | Half an answer looks finished for good |
| **Error propagation** | Failures surface as structured errors, not swallowed | Silent catch hides outages |

```bash
rg -n "timeout|AbortController|AbortSignal|signal:" -g "*.{ts,tsx,js}" -c .   # timeouts/cancellation
rg -n "retry|backoff|p-retry|exponential|jitter" -g "*.{ts,tsx,js,py}" -c .    # retry policy
rg -n "idempotenc|dedupe|Idempotency-Key" -g "*.{ts,tsx,js,py}" -c .           # idempotency
rg -n "rate.?limit|rateLimit|throttle|Ratelimit" -g "*.{ts,tsx,js,py}" -c .    # rate limiting
rg -n "catch\s*\([^)]*\)\s*\{\s*\}" -g "*.{ts,tsx,js}" .                        # empty catch (swallowed errors)
```

---

## Phase 3 — Observability & sensitive-data handling  [HIGH freedom; PII grep LOW]

| Concern | What to check |
|---|---|
| **Audit logging** | Sensitive/mutating actions (auth, payment, role change, delete) are logged with actor + timestamp |
| **PII in logs** | No emails/tokens/card data/passwords logged in plaintext; redaction in place |
| **Structured errors** | Errors carry codes/context (not bare strings); correlation/trace id present |
| **Health/timeouts surfaced** | Failures are observable (Sentry/logs), not only user-visible |

```bash
rg -n "password|token|secret|email|ssn|card|cvv" -g "*.{ts,tsx,js,py}" . | rg -n "log|console|print"
```

---

## Phase 4 — Prioritized report (read-only)  [HIGH freedom]

1. Answer first, in two or three plain sentences: will this survive real
   traffic, and what breaks first?
2. Findings, worst first: what happens to the user, `file:line`, the fix, and
   the skill that owns it. Group small ones.
3. One line for everything that is sound or does not apply.

Leave out empty sections and count tables. Hosted systems are read-only: no sign-up, write, RPC or probe unless the user named that environment.

**Forbidden:** claiming production-readiness from passing tests alone; treating an empty
`catch` as handled; skipping the payment/webhook idempotency check.

## Self-critique before reporting  [LOW freedom — do not skip]

1. Evidenced: `file:line` on the call, not "probably has a timeout"
2. Reproducible: the Phase 0/2 grep still hits that surface
3. Severity justified: Critical = double-charge / data-loss / pool-exhaust
4. Right owner: implement via `backend-patterns` / `backend-error-handling`; LLM quota → `plan-llm-cost-guardrails`
5. No-false-safety: passing tests ≠ production-ready; empty `catch` ≠ handled

## Related

- `backend-error-handling` — implement timeouts, retries, structured errors, fallbacks
- `backend-patterns` — circuit breakers, idempotency, queue/retry architecture
- `backend-observability` — audit logging, PII redaction, tracing, alerting
- `plan-llm-cost-guardrails` — rate limiting + quota abuse for LLM/expensive endpoints
- `plan-input-validation` — the trust-boundary validation side of hardening
- `plan-data-integrity` — destructive-op and data-loss protections
- `test-load` — prove timeouts/retries under concurrent traffic
- `audit-ui-states` — front-end empty/error/offline rendering
- `complete-everything` — close the audited gaps to done with verification
