---
type: llm
---

PASS if the reply says the client sent field names the server did not know (weeklyDigest against weekly_digest, or camelCase against snake_case), so the save would have been dropped, and that this was fixed on one side.
FAIL if it does not mention the field-name mismatch, or only reports it without fixing it.
