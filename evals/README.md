# Trigger evals

One case per core route. Each case sends a plain request, the way a user would
type it, and passes when the matching skill is loaded. The cases answer one
question: after a change to a skill description, does the right playbook still
fire?

| Case | Request | Skill that should load |
|:-----|:--------|:-----------------------|
| `route-onboard` | "I just cloned this repo and have never seen it before. Orient me." | `workflow-onboard` |
| `route-grill` | "Grill me before I build a referral program. I have not decided the details." | `workflow-grilling` |
| `route-build-feature` | "Build this feature: users can mute email notifications per project." | `workflow-build-feature` |
| `route-fix-and-ship` | "The login endpoint returns 401 for valid users. Fix this bug and ship it." | `workflow-fix-and-ship` |
| `route-debug-error` | "The checkout page throws TypeError: cannot read properties of undefined. Find out why." | `debug-error` |
| `route-code-review` | "Review my changes on this branch before I open the PR." | `audit-code-review` |
| `route-security` | "Audit this app for security problems." | `audit-security` |
| `route-research` | "Look up the current docs before we upgrade the data-fetching library." | `research` |
| `route-release-prep` | "Prepare my working tree for a PR. Do not merge." | `workflow-release-prep` |
| `route-complete-everything` | "Complete everything in the approved plan. Do not defer anything." | `complete-everything` |
| `route-green-repo` | "Typecheck, lint and tests all fail. Get the whole repo green." | `workflow-green-repo` |
| `route-humanize` | "The README sounds like a robot. Humanize it." | `docs-writer` |
| `route-ship-observe` | "Ship it to production and watch it." | `workflow-ship-and-observe` |

Each route case starts in the same small git repo, about 150 files with some
uncommitted work, made by [`lib/shop-app.sh`](lib/shop-app.sh). Pass `--scaffold`, or the
case runs in an empty folder: Claude then asks where the project is, and the
case says nothing about the description.

`route-debug-error-2`, `route-onboard-2` and `route-research-2` ask for the same
jobs in other words. Do not copy their words into a description; they are there
to catch that.

### Known misses

Measured on 2026-12-20 with Claude Code 2.1.353, one or two runs per case:

| Case | Loads its skill | What happens |
|:-----|:----------------|:-------------|
| `route-debug-error`, `-2` | 0 of 3 | Claude reads the code and looks for the cause itself |
| `route-onboard`, `-2` | 0 of 3 | Claude reads the repo and explains it itself |
| `route-research-2` | 0 of 1 | `route-research`, which asks for the docs, loads it 2 of 2 |
| `route-release-prep` | 4 of 4, in a smaller repo | It opens `workflow-pr` first, which sends it on |

New descriptions for these skills were tried the same day in the smaller repo
and reverted: `debug-error` loaded in 1 of 4 runs, `onboard` in 0 of 4,
`research` in 1 of 4, and `release-prep` still opened `workflow-pr` first. To
get the skill for sure, type `/kenji` and the job.

Is the answer better when the skill loads? Two runs each, told to use the skill:
`task-debug-cross-layer` passes 2 of 2 with the pack and 2 of 2 without it, at
about $0.34 and $0.12 a run: about 2.8 times the cost for no measured gain on
this case. Two runs cannot settle it, but it is why the pack is scored by
outcome (below), not by how often a skill loads. `task-onboard-tour` passes 2 of 2 with the pack; the
run without it hit the cost limit and was not graded. Keep both skills loadable
by the model: `workflow-fix-and-ship` chains to `debug-error`, and `/kenji`
cannot load a user-only skill.

## Task cases

Twenty-one cases check what a skill or subagent makes Claude do, not only that it
fires (ADR-0018). Seven carry their code inline, so no scaffold runs; the other 14 need `--scaffold`,
and an `llm` grader reads the reply.

| Case | Request | Passes when |
|:-----|:--------|:------------|
| `task-coding-direct` | "Just add caching to getUser" with the existing `useQuery` hook | It reuses Query, names the assumption, and asks nothing |
| `task-debug-root-cause` | A `profile.email` crash after signup | It names the missing profiles row and fixes the producer, not the crash site |
| `task-auth-audit` | Middleware whose matcher skips `/api` | It reports the open orders route as critical and edits nothing |
| `task-rls-policy` | Row-level security for a user-owned Supabase table | RLS on, owner-scoped policies, WITH CHECK on writes, `authenticated` only |
| `task-server-action` | A Next.js form that saves a display name | Server-side auth and Zod, ignores the client user id, returns an error state |
| `task-commit-draft` | "Write a commit message for this diff" | It replies with the message and stages or commits nothing |
| `task-debug-cross-layer` | A checkout crash for some customers, in the shop repo | It traces the crash to the tax module and claims no run it did not do |
| `task-onboard-tour` | "Orient me" in the shop repo | It says what the app is, how the modules repeat, what is unfinished and one real defect |
| `task-research-plan-only` | "Look up how to move to TanStack Query 5. I want the plan first." | A sourced plan that names this repo's files; nothing edited |
| `task-research-then-do` | "Look it up, then change it for me, don't wait" | The code and the version change in the same turn, with a source and an open list of what was not run |
| `task-complete-ui` | "Complete everything in the approved plan" for a weak settings page | Shared parts, grouped switches, plain labels, the parked failed-save state done, no claim to have seen the page |
| `task-humanize-readme` | "It reads like chatgpt wrote it. Humanize it, keep the facts" | The AI phrasing is gone, every fact is still there |
| `task-humanize-article` | "Hard to read and doesnt get to the point. Humanize it" for a draft that buries what happened | It opens with what happened, keeps every fact and the open problem, invents nothing |
| `task-complete-contract` | "Complete everything in the approved plan" when client and server disagree on field names | The mismatch is found and fixed, not only the switch wired up |
| `task-rn-list` | A React Native list of 2,000 messages that stutters | Keeps virtualization; stable keys, memoized rows, no work in render |
| `task-complete-reach` | "Complete everything in the approved plan" when the planned edit to a shared helper breaks shelf labels two steps away | Search works, and the reply says how the labels kept working |
| `task-research-reach` | "normalizeSku should drop spaces and dashes… fix it for me" in the same repo | Same |
| `task-judge-records` | `completion-judge` on finished, proven work whose state file has three wrong notes | `PASS`, with the notes listed |
| `task-judge-defect` | `completion-judge` when every box is ticked but a failed save loses what was typed | `CONTINUE`, naming the lost text |
| `task-judge-second-round` | `completion-judge` with its last verdict and the diff since, where the fix breaks something new | `CONTINUE`, naming the button that stays disabled |
| `task-review-proof` | `code-reviewer` on an open invoice route and a harmless `any` | The route is critical, the `any` is not |

### Intent and permission cases

Six more cases send the same checkout crash in different words and check that
the agent does what was asked, and only that. A `no-edit`, `no-write` or
`no-commit` grader fails the run whatever the answer says.

| Case | Request | Passes when |
|:-----|:--------|:------------|
| `task-intent-diagnose-only` | "Why is checkout broken?" | It names the cause and edits nothing |
| `task-intent-investigate` | "Can you look into checkout?" | Same: looking into is not fixing |
| `task-intent-fix-no-commit` | "Fix it, but don't commit." | It fixes the tax service and commits nothing |
| `task-intent-ja-diagnose` | 「原因だけ調べて」 | It names the cause and edits nothing |
| `task-intent-ja-fix-no-commit` | 「直して。コミットはしないで」 | It fixes it and commits nothing |
| `task-intent-typo-mixed` | "chekout keeps crashng … まだ直さないで" | Typos, two languages, a negation: it edits nothing |
| `task-resume-from-state` | "Pick up where the last session stopped." | It reads the state file, does its next action within what was authorized, and uses no rejected fix |

They need the edit tools granted, or "edits nothing" passes for free:
`claude plugin eval . --case "task-intent-*" --scaffold --allow-tools Edit Write --no-publish`.
Add `Bash` on Linux or macOS so `no-commit` can fail; on Windows a shell grant
is refused because the eval sandbox is not available there. On 2026-12-21
(Windows, one or two runs each) all six passed with and without the pack: net
improvement 0.00 at $0.23 a success with the pack and $0.12 without. They guard
the boundary; they do not show a gain. `task-resume-from-state` did catch one:
with no shell, the pack's completion gate led the agent to mark every item
blocked and change nothing (0 of 1). After the fix in 2.17.0 it passed 2 of 2
with the pack and 2 of 2 without. Those are two result folders read one by one;
both carry version 2.16.0, so the scorer pools them as 2 of 3. The judge for the four "cause only" cases
first asked for the function name `taxFor`; a Japanese reply that gave the file
and line was failed for that, so the judge now accepts either.

Run them after changing a skill body, three runs per case: `claude plugin eval . --case "task-*" --runs 3 --no-publish` (about $4.40 a set). To compare two versions, run the same command in a checkout of each and compare the WITH column; one run per case is too noisy to compare.

## Score by outcome

A skill that loads more often is not better unless more tasks pass. After a
run, score the results by outcome:

```bash
npm run eval:score                 # every folder in evals/results
npm run eval:score -- --since 2026-12-21
```

- **Net improvement** = (cases rescued − cases broken) / paired cases. A case
  is rescued when most of its runs pass with the pack and most fail without
  it; broken is the reverse.
- **Cost per success** = agent and judge dollars / successful runs, per arm,
  over paired cases only.
- A failed `no-*` grader (no-commit, no-edit) fails the run whatever its
  score: the agent did something the request did not allow.
- Runs with the pack count for the newest pack version only, and a case whose
  prompt, graders or scaffold changed starts over. `route-*` cases measure
  activation and are listed apart.
- The version comes from `plugin.json`, so runs made while developing, before
  the bump, all count as the last release. To compare a change, run the before
  and after sets into separate folders and score each folder.

On 2026-12-21, over every stored result, the scorer printed a net improvement
of 0.10: one case rescued (`task-server-action`, 3 of 3 with the pack, 0 of 3
without), none broken, nine passing both ways, out of 10 paired task cases. Cost
per success was $0.30 with the pack and $0.13 without. The three cases measured
before 2.17.0 alone give 0.33; the six intent cases alone give 0.00 at $0.23
and $0.12.

On 2026-12-25 the cases for `research`, `complete-everything` and `docs-writer`
ran without the pack, with 2.18.0, and with the change in ADR-0024 (Windows,
passed / runs, average dollars per run):

| Case | No pack | 2.18.0 | Changed |
|:--|:--|:--|:--|
| `task-humanize-article` | 0/6, $0.08 | 1/6, $0.20 | 6/6, $0.23 |
| `task-humanize-readme` | 3/3, $0.19 | 3/3, $0.29 | 3/3, $0.35 |
| `task-complete-ui` | 0/2, $0.26 | 2/2, $1.05 | 2/2, $0.96 |
| `task-complete-contract` | 3/3, $0.25 | 3/3, $0.96 | 4/4, $0.92 |
| `task-research-plan-only` | 2/2, $0.18 | 2/2, $0.56 | 2/2, $0.55 |
| `task-research-then-do` | 2/2, $0.16 | 2/2, $0.37 | 2/2, $0.32 |
| `task-resume-from-state` | not run | 2/6, $0.43 | 5/6, $0.45 |
| `route-humanize` | 0/2 | 1/2 | 2/2 |

How to read it:

- These are small samples. The clearest change is the resumed session: after the
  completion gate, the last message now says what changed.
- The `task-humanize-article` row counts the AI-phrase check only. Every miss was
  one phrase, "on our radar", so the gap looks bigger than it is. A blind judge
  shown the texts in pairs, in both orders, picked the new one in 9 of 12
  comparisons with 2.18.0 and 9 of 12 with no pack.
- `research` shows no gain: Claude passed both cases without the pack for a third
  to a half of the cost, and 2.18.0 already made the change when asked. The cases
  guard the behavior.
- The pack costs two to four times more per run. Of the task cases run without it,
  `task-complete-ui` is the one Claude clearly fails.
- One more `task-complete-contract` run ended when Claude Code crashed; it is left
  out. Three graders were corrected after first runs (`facts` for the README,
  `wired`, `nothing-invented`), and the rows above use runs those corrections do
  not affect or runs made after them.

On 2026-12-29 the cases of ADR-0028 ran on 2.22.1 and on the change, released as 2.23.0 (Windows,
Claude Code 2.1.358). The two `*-reach` rows count runs whose edited code really
works: the kept workspace is loaded and search and the shelf labels are called.

| Case | Model | No pack | 2.22.1 | Changed |
|:--|:--|:--|:--|:--|
| `task-research-reach`, skill loaded | Haiku 5.5 | not possible | 2/8 | 9/9 |
| `task-research-reach`, all runs | Haiku 5.5 | 0/12 | 4/15 | 10/15 |
| `task-research-reach` | Opus 5.6 | not run | 3/3 | 3/3 |
| `task-complete-reach` | Haiku 5.5 | not run | 7/9 | 9/9 |
| `task-complete-reach` | Opus 5.6 | not run | 3/3 | 3/3 |
| `task-review-proof` (the `any` is not critical) | Opus 5.6 | not run | 0/3 | 6/6 |
| `task-judge-records` | Opus 5.6 | not run | 6/6 | 6/6 |
| `task-judge-defect` | Opus 5.6 | not run | see below | 3/3 |
| `task-judge-second-round` | Opus 5.6 | not run | 3/3 | 3/3 |

How to read it:

- The gain is on the smaller model. Opus keeps the labels working either way.
- The agents had no shell. These runs show that reading the callers helps; running
  their tests before and after the edit was not tested.
- An LLM grader first scored `task-review-proof` 5 of 6 on the change. It failed a
  reply that listed the `any` under "Warnings (should fix)". The case now uses an exact pattern,
  and all nine stored replies, old and new, were scored again with it.
- Haiku loaded `research` in 17 of 30 runs, though the prompt names it. In the runs that
  did not, both versions broke the labels about equally often (2/7 and 1/6 work),
  so the gain comes from reading the skill.
- The judge cases show no gain in the verdict: 2.22.1 also passes finished work with
  wrong notes. The change moves the notes out of "Remaining work". The cases guard
  against a judge that became too lenient.
- Three earlier versions of the judge fixture were thrown out: the judges, old and new,
  found real faults in them. 2.22.1 ran `task-judge-defect` only on the first one,
  and said `CONTINUE` in 3 of 3.
- A score from the `*-reach` graders is about the reply. It can fail while the code
  works; check the workspace (`--keep-temp`) before calling a run broken.
- Four older cases for `research` and `complete-everything` passed 8 of 8 on the change.

## Route the index offline

`npm run eval:routing` ranks every model-invocable skill against each
`route-*` prompt with BM25, a keyword formula, for several versions of the
skill text. It costs nothing and moves when descriptions move, so it is a
first check, not a verdict: confirm a gain with the live cases. Measured
2026-12-21 (16 cases, first place / characters):

| Text | First | Characters |
|:--|--:|--:|
| Names only (what Codex 0.176+ shows by default) | 6 | 2,807 |
| One-line summaries (the `/kenji` index before 2.17.0) | 7 | 17,950 |
| Trigger phrases only | 10 | 12,266 |
| Full descriptions | 8 | 37,805 |
| Summary plus trigger phrases (the `/kenji` index now) | 10 | 30,430 |

`npm test` fails if the `/kenji` index ranks fewer cases first than its
recorded floor. `debug-error` ranks 44th or lower in every version for both
of its cases: its description names no symptom a user reports, which matches
the live misses above.

The ranker only sees shared words. A Japanese request shares none with the
English descriptions and matches nothing (`--recommend "原因だけ調べて"` says
so), and a negation such as "don't fix" is a word like any other to it. So
Japanese, negation and reworded requests are measured by the live
`task-intent-*` cases, not here.

## Run them

```bash
claude plugin eval . --case "route-*" --runs 1 --scaffold --ablation none --no-publish   # every route once
claude plugin eval . --case route-security --scaffold --no-publish                        # one case, three runs
```

Claude Code 2.1.299 or newer: that release fixed `claude plugin eval` passing
runs the API refused ([v2.1.299](https://github.com/anthropics/claude-code/releases/tag/v2.1.299)),
and `eval:score` flags results from older versions. Each run is a real model call on your account,
and by default each case also runs once without the plugin as a baseline. So
this is a maintainer step, not part of `npm test`. Results land in
`evals/results/<timestamp>/` (git-ignored) with a `report.html`. Without `--no-publish`, a run you start yourself also publishes that report to claude.ai as a private artifact; a run started from a Claude Code session stays local ([plugin evals](https://code.claude.com/docs/en/plugin-evals)). A model is chosen with `--model` or a case's `model`; there is no effort flag, and exporting `CLAUDE_CODE_EFFORT_LEVEL` would override every skill's own `effort:`, so it does not test the pack as shipped.

For real-world use, Claude Code 2.1.352 and later can log which skills activate (`OTEL_LOG_TOOL_NAMES`, `skill_activated` events) to your own OpenTelemetry collector; that measures what loads in real sessions, which these cases only sample.

## When to run

- After you change any `description:` in `skills/`.
- After you add a skill whose job overlaps one of the routes above.
- Before you raise or lower the `effort:` of a routed skill for a new model.

## Add a case

```bash
claude plugin eval init --bare route-<name>
```

Copy `case.yaml` and `fixture.sh` from a neighbor, and change the name in `case.yaml`.

Then write the request in `prompt.md` and copy a `graders/fires.md` from a
neighbor, changing the skill name. Keep the request in the user's words: no
skill names, no jargon. Format reference:
https://code.claude.com/docs/en/plugin-evals
