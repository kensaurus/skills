---
name: handoff
description: >-
  Compact the current conversation into a handoff document for a fresh agent:
  state, next steps, suggested skills, gotchas, saved to ~/handoffs.
  User-invoked via /handoff; an optional argument sets the next session focus.
  Use when "write a handoff", "hand off to a new session", or before ending a
  long session.
disable-model-invocation: true
license: MIT
effort: low
---

# Handoff

**Degree of freedom: LOW.** Contents, redaction, and where it is saved
`[LOW freedom — run exactly]`. What to emphasize for the next session
`[HIGH freedom]`.

> Adapted from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT).

## How to reason

1. Observe: what is done, verified, and still open
2. Interpret: which claims are implemented vs scoped-verified vs assumed
3. Classify: include / point-at-artifact / omit (already in an ADR)
4. Severity: a false "green" in the handoff is worse than a missing detail

## Worked example

> **Observe:** auth UI landed; RLS migration is a local file only; tests not run.
> **Interpret:** UI is implemented, backend is not deployed-verified.
> **Classify:** write "implemented, not verified"; point at the migration path; do not say SHIP.
> **Save:** `~/handoffs/<repo>-<YYYY-MM-DD>-<topic>.md`, print the path; do not commit the handoff into the repo.

## Self-critique before writing

- Ladder honest: no upgraded verification claim
- No secrets: keys/tokens/PII redacted
- Pointers not copies: ADRs and plans referenced by path
- Right owner: permanent decisions → a decision record, not this file

Write a handoff document summarizing the current conversation so a fresh agent
can continue the work. Save it as `~/handoffs/<repo>-<YYYY-MM-DD>-<topic>.md`
(create the folder if it is missing), so it survives a reboot, and print the full
path. Do not save it in the OS temporary directory or the current workspace.

## Contents

- Objective: what the user asked for and the scope they approved.
- State: what is done, with the command and result that prove it, and what is merely edited.
- Decisions: what was decided and why, in one line each.
- Tried and failed: each approach that did not work, with the reason.
- Next steps: the concrete remaining work, in order, with file paths. Work that needs no answer comes first. Put a question just before the step that needs it, and say what the code or UI already shows about the answer.
- Waiting for approval: anything the next session must ask about before doing.
- Suggested skills: which skills the next agent should invoke, and for what.
- Pointers, not copies: do not duplicate content already captured in other
  artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path
  or URL instead.
- State each fact once, in the section where it matters most, and leave out a section that has nothing in it.
- Gotchas: anything non-obvious the next agent would otherwise rediscover the
  hard way (flaky tests, env quirks, decisions already ruled out).

## Rules

1. Redact sensitive information: API keys, passwords, tokens, PII.
2. If the user passed an argument, treat it as the next session's focus and
   tailor the document accordingly.
3. Be honest about verification state — use the ladder from
   `verification-before-completion`: implemented → scoped verified → repository
   green → PR green → deployed verified. Never upgrade a claim in a handoff.
4. Permanent decisions (stack, layering, rejected alternatives) belong in
   a decision record, not in the handoff. Point at `docs/adr/INDEX.md` if it exists;
   do not re-copy those records here.
