# 0028. Run the tests that reach the change, and judge the work, not its notes

Status: Accepted            Date: 2026-12-29
Builds on: ADR-0022 (score by outcome), ADR-0024 (improve the skills that run)

## Context

Measured on the maintainer's main computer, Claude Code only, 2026-12-04 to
2026-12-29:

- `completion-judge` returned `CONTINUE` in 138 of 163 runs. Of 36 findings
  drawn at random and labeled by hand, 12 were real defects, 11 were missing
  proof and 13 were corrections to the run's own notes. Notes were the only
  reason in about 3 of 30 sampled `CONTINUE` answers.
- `research` and `complete-everything` said to run "focused tests". Neither said
  to look for the callers of the code being changed.
- `agents/code-reviewer.md` called any `any` type critical.
  `audit-code-review` called it non-blocking in one place and "BLOCK" in another.

Papers, read 2026-12-29:

- A study of skill libraries found that wider verification raised the resolved
  rate by 11.3 points on SWE-bench Pro, while stronger routing and adherence gave
  no significant gain ([arXiv 2612.26833](https://arxiv.org/abs/2612.26833)).
- A map of affected tests cut broken tests from 6.08% to 1.82%, while a bare
  instruction to do TDD raised them to 9.94%. One small model, one run per arm,
  and slightly fewer tasks solved ([arXiv 2603.17973](https://arxiv.org/abs/2603.17973)).
- Four specialist reviewers judged patches no better than one
  ([arXiv 2511.16708](https://arxiv.org/abs/2511.16708)).
- Ten reviewers agreed on a flaw that did not exist, and one real test showed it
  ([arXiv 2604.19049](https://arxiv.org/abs/2604.19049)).

## Decision

1. **Find what depends on the change first.** `research` and
   `complete-everything` search for callers, follow re-exports and other names,
   and run the tests that reach them before and after the edit. When the request
   to the letter breaks a caller, the agent meets its goal another way and says so.
2. **Notes do not cause another round.** `completion-judge` lists stale counts,
   dates and wording in the state file under "Record fixes". Missing proof, false
   claims about the level and wrong text in what ships still mean `CONTINUE`.
3. **A second judgment is narrower.** With its last verdict and the diff since, the
   judge checks the open findings, that diff and the code it reaches. Without
   both, it judges everything again.
4. **A blocking review finding needs proof:** the input and the wrong result, or a
   command that fails. `any` alone does not block.

## Rejected alternatives

- **A panel of specialist reviewers by default.** More tokens, no measured gain.
- **A tool that builds a test map for each repo.** It adds a dependency and covers
  one language at a time; the agent can search for callers.
- **A random seed in design prompts.** The Messages API has no seed setting, and the
  papers read did not test design. Any trial needs a blind test first.
- **Dropping the judge, or a limit on its rounds.** A third of its sampled findings
  were real defects.

## Consequences

Measured the same day; the table is in `evals/README.md`.

- With `research` loaded, Haiku 5.5 kept a distant caller working in 9 of 9 runs,
  against 2 of 8 before. Opus 5.6 did so in every run on both versions. The agents
  had no shell, so this shows that reading the callers helps. Running the tests
  before and after the edit was not tested.
- `code-reviewer` stopped blocking on a harmless `any` (0 of 3 before, 6 of 6
  after) and still blocked on the open route every time.
- The judge's verdicts did not change in the tests. Few rounds in the sampled
  history came from notes alone, so expect a small saving.
- One fixture, small samples and one computer. The cases are guards, not proof for
  every repo. Agents that never load the skill get nothing from it.
