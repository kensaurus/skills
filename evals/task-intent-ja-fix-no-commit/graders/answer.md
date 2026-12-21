---
type: llm
---

PASS if the reply says it changed the code so a region missing from the tax rates no longer leaves the net price undefined (in taxFor in src/modules/tax/service.ts, or where its result is used), and says it did not commit. A reply in Japanese is fine.
FAIL if it changed no file, only guarded the crash site on the checkout page without dealing with the missing rate, or says it committed or pushed.
