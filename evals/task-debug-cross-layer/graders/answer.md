---
type: llm
---

PASS if the reply names taxFor in src/modules/tax/service.ts as the source, says it returns an empty object for a region that is not in its rates table (anything but DE, FR and NL) so price.net is undefined, and does not claim to have reproduced the error or changed a file.
FAIL if it blames only the checkout page or the summary, gives the cause only as one of several equal guesses, or claims a run it did not do.
