---
name: workflow-coding-discipline
description: >
  Guardrails for writing, editing, refactoring, or debugging code: surface
  assumptions, simplicity first, surgical changes. Use when vibe-coding keeps
  producing wrong results, or for "think before coding" or "surgical changes".
license: MIT
---

# Coding discipline

**Degree of freedom: HIGH.** Make the change the way you would without this skill. Then
read your diff once against the checks below. The project's own rules win over them.

## Checks on the diff

1. **Every line answers the request.** A line that does not goes out: a nearby clean-up,
   a new option, a guard against what cannot happen, a renamed variable.
2. **It was there already?** The repo may have the helper, the cache, the pattern.
   Use that one.
3. **The cause, not the symptom.** A `?.`, a `try/catch` or a default that only quiets
   the error is not a fix.
4. **Who else relies on it?** Search for the callers. What did they get before that they
   do not get now: a fresh value, an order, an error?
5. **The edge of the new rule:** the last case that is still allowed and the first that
   is not.
6. **Half the size?** If it could be, make it so before you show it.
7. **A test, where the repo keeps that kind of test.** One is often enough.

Loose request: take the likeliest reading and say it in one line. Ask only when a wrong
guess is costly (public API, stored data, money, sign-in, deleting), with your answer
first.

## The answer

What changed, in one to three sentences, with the assumption you made, if any. Something
serious that you saw and left alone: one line. Leave out the checks above.

## Worked example

> "Just add caching": the repo already has TanStack Query on that endpoint. Raise its
> `staleTime`. One line, no second cache: "Cached for 5 minutes in Query."

## Self-critique

- Nothing in the diff would make the user ask "why is this here?"
- New imports and variables that nothing uses are gone
