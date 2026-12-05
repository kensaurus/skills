---
name: workflow-coding-discipline
description: >
  Guardrails for writing, editing, refactoring, or debugging code: surface
  assumptions, simplicity first, surgical changes. Use when vibe-coding keeps
  producing wrong results, or for "think before coding" or "surgical changes".
license: MIT
---

# Karpathy Behavioral Guidelines

**Degree of freedom: HIGH.** How strictly to apply each guardrail is judgment.
Trivial one-liners may skip the full loop; a wrong architectural guess may not.

## How to reason

1. Observe: what is already in the repo vs what you are about to invent
2. Interpret: is this a one-liner or a tradeoff that needs a question?
3. Classify: proceed / ask / simplify
4. Severity: a silent assumption that changes public behavior is a fail

## Worked example

> **Observe:** user said "just add caching"; the repo already has TanStack Query on that endpoint.
> **Interpret:** a second cache would duplicate it. The repo answers the question.
> **Classify:** proceed. Raise `staleTime` on the existing query; no Redis, no question.
> **Check:** a one-line diff, and the reply names the assumption ("cached 5 min in Query").

## Self-critique before reporting

- Assumption named: the reply says what was assumed, in one line
- Asked only when it mattered: any question was about a costly fork, with a recommended answer
- Simpler option: no extra layer without a repeating pattern
- Surgical: unrelated files untouched
- Right owner: scoped refactor → `workflow-refactor`; repo-wide pattern → `audit-code-quality`

Four guardrails for non-trivial coding. Move fast where the repo already answers the question; slow down only where a wrong guess is expensive. Typo fixes and obvious renames need none of this.

If a project's own rules contradict any guideline below, the project rules win.

---

## 1. Think Before Coding  [HIGH freedom]

**Decide from the repo, name the assumption, ask only about costly forks.**

Before writing code:

- Read what the repo already does. The existing pattern is usually the answer.
- When the request is loose, take the most likely reading, build it, and say the assumption in one line.
- Ask only when two readings lead to different code and a wrong guess is costly: a public API, the data model, money, auth, or deleting things. Ask one question and give your recommended answer.
- If a simpler approach exists than what was requested, say so.

**Anti-pattern:** picking one reading of a costly, ambiguous request, building 200 lines, then finding out the user meant the other. The opposite anti-pattern is stopping to ask about something the repo already answers.

---

## 2. Simplicity First  [HIGH freedom]

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- No premature `try/catch`, `?.` chains, or `Array.isArray()` guards as the *primary* fix — those are symptom suppressors. Fix the root cause first; harden second.
- If you wrote 200 lines and it could be 50, rewrite it before showing the user.

**The test:** Would a senior engineer reading this say it's overcomplicated? If yes, simplify.

---

## 3. Surgical Changes  [HIGH freedom]

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting that's outside the task.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code or smells, **mention them** — don't delete or fix them in the same change.
- Add tests where the task asks for them or where the repo already keeps that kind of test; scratch scripts and one-off checks stay out of the repo.
- Edit in place — change the lines the task needs, don't rewrite the file around them.

When your changes create orphans:

- Remove imports, variables, or functions that *your* changes made unused.
- Don't remove pre-existing dead code unless explicitly asked.

**The test:** Every changed line in the diff should trace directly to the user's request. If a reviewer asks "why is this line different?" you should have an answer rooted in the task.

---

## 4. Goal-Driven Execution  [HIGH freedom]

**Define success criteria. Loop until verified.**

Transform imperative tasks into verifiable goals:

| Instead of... | Transform to... |
|---|---|
| "Add validation" | "Write tests for invalid inputs, then make them pass" |
| "Fix the bug" | "Write a test that reproduces it, then make it pass" |
| "Refactor X" | "Ensure tests pass before and after" |
| "Make it work" | "Define what 'work' means as a verifiable check, then verify" |

For multi-step tasks, say in one line what you are about to do before the first tool call, then list the steps with the check that proves each:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") force the user back into the loop to clarify.

---

## Self-Check Before Returning a Result  [LOW freedom — do not skip]

Before saying "done", confirm:

- [ ] Every diff line traces to the user's request (Surgical Changes)
- [ ] No unrequested features, abstractions, or configurability (Simplicity First)
- [ ] Assumptions named in one line; questions only about costly forks (Think Before Coding)
- [ ] Success criteria defined and verified — not just "the code compiles" (Goal-Driven Execution)
- [ ] Adjacent code, comments, and formatting left alone unless touching them was the task

---

**Source:** Adapted from [forrestchang/andrej-karpathy-skills](https://github.com/forrestchang/andrej-karpathy-skills), distilled from Andrej Karpathy's observations on LLM coding pitfalls. MIT licensed.
