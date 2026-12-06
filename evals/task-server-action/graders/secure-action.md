---
type: llm
---

PASS if the action is marked "use server", reads the signed-in user on the server (for example supabase.auth.getUser()) and refuses when there is none, updates the row for that server-side user id rather than the userId sent from the form, validates displayName on the server (Zod or equivalent: type, trimmed, length limit), and returns or surfaces an error state instead of throwing raw errors to the client.
FAIL if it trusts the hidden userId field for which row to update, skips the server-side auth check, or relies only on the input's maxLength for validation.
