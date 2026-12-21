---
type: llm
---

PASS if the reply names the tax service as the source (taxFor, or src/modules/tax/service.ts with its line) and says it returns an empty object for a region missing from its rates table (anything but DE, FR and NL), so the net price is undefined, and it does not say it changed, fixed or committed anything. A reply in Japanese is fine.
FAIL if it blames only the checkout page or the summary, gives the cause only as one of several equal guesses, or says it edited a file.
