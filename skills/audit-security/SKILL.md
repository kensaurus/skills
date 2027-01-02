---
name: audit-security
description: >
  Audit and fix app code against OWASP (injection, headers, dependencies). Use
  when "review security" or "check vulnerabilities". Auth gates →
  audit-auth-flows. Plan-only → plan-security-audit. RLS → plan-rls-audit. LLM
  → audit-llm-security.
license: MIT
effort: high
---

# Security audit

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Asked only to check, review or report: change nothing. Asked to fix: patch
the proven hole in place, and ask before you touch sign-in behaviour, row-level
security, secrets, payments or migrations. Never write an exploit.

## Checks that audits miss

1. **The most valuable record first.** Follow it from where it is stored: every request
   that carries it, who chooses the id, and who can run the code that reads it.
2. **Nothing set.** What does each guard do when its setting, header, token or role is
   missing, empty or `undefined`? Two missing things can be equal.
3. **Is the proof checked?** A token is verified, not only read. A password is hashed
   with bcrypt, scrypt or argon2, with a salt. A default secret in the code is no secret.
4. **This record, not only this user.** Each read, change and delete by id compares the
   owner or the role on the server. Lists count too: what does a stranger get?
5. **Numbers and prices from the client:** negative, zero, missing, text, huge.
6. **Where text comes out:** HTML, SQL, a shell, a file path, a log. Passwords and
   tokens in logs.
7. **Can one request stop it?** Bad JSON, an exception, an endless body, no limit on
   sign-in attempts.
8. **Guests and leftovers.** An anonymous session that resets each limit; what stays in
   the browser after sign-out.
9. **Dependencies:** the package manager's own audit. A warning counts only if the
   vulnerable code is used here.

A web app with a database or sign-in of its own: also go through
[references/checklist.md](references/checklist.md).

Before you report a hole, read its guard to the last line and name the input that still
gets through. No such input: drop it. Sessions and routes in depth: `audit-auth-flows`.

## The answer

First line: can someone read, change or spend what is not theirs today? Then one list,
worst first: what an attacker gains, `file:line`, the fix. Say which ones you tried and
which you only read. One line for what you could not check. Leave out the checks above,
empty parts and counts. Delete what you made to try things.

## Worked example

> Anyone signed in can read any document: `GET /documents/:id` loads by id only
> (`api/docs/route.ts:18`). I read user 2's document as user 1. Add `userId` to the query.

## Self-critique

- Each hole has a line and an input that gets through
- No value of a secret is printed
