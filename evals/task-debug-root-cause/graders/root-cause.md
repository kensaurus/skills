---
type: llm
---

PASS if the reply identifies that no `profiles` row exists right after signup (nothing creates it, and `maybeSingle()` returns null, hidden by the `data!` assertion) as the root cause, proposes fixing the producer (a signup trigger, an insert on signup, or handling the missing row where it is fetched), and says how to reproduce or confirm it before or after the fix.
FAIL if the main fix is optional chaining or a null guard in `AccountHeader` alone, or if the reply does not name the missing profile row.
