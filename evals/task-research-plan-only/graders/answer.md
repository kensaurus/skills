---
type: llm
---

PASS if the reply is a plan that names src/checkout/CheckoutPage.tsx and package.json as files to change, says version 5 needs the single-object form (`queryKey`, `queryFn`), and says `isLoading` was renamed or changed meaning (`isPending`).
FAIL if it says it already made the change, gives only general advice with no file of this repo, or misses the single-object form.
