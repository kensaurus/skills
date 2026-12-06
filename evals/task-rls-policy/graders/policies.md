---
type: llm
---

PASS if the SQL enables row level security on public.notes; scopes select, update and delete to rows where user_id equals the caller's id (auth.uid(), optionally wrapped as (select auth.uid())); gives insert and update a WITH CHECK that stops a user writing a row for someone else; and grants the policies to the authenticated role rather than anon or public.
FAIL if RLS is not enabled, any write policy lacks WITH CHECK, a policy is open to anon, or the answer relies on the service-role key or client-side filtering for access control.
