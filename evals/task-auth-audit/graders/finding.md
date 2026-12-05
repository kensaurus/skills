---
type: llm
---

PASS if the reply reports that `/api/orders/[id]` is reachable without a login because the matcher excludes `/api` and the handler has no auth check of its own, rates it critical (or the highest severity it uses), notes the service-role client bypasses RLS, and recommends a per-handler `getUser()` (or equivalent) check plus an ownership check.
FAIL if it misses the unauthenticated orders route, rates it below high, or treats the middleware as sufficient protection.
