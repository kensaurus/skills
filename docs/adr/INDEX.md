# Architecture Decision Records — index

Decision memory for agents and humans. **Code shows what was decided; this
shows why, and what was rejected.** Read this before proposing a change to
architecture, dependencies, conventions, or distribution. An Accepted ADR
is not a suggestion. Re-proposing a rejected alternative is the slowest
form of drift.

If a change genuinely needs to contradict an Accepted ADR: **surface it, cite
the ADR, and ask.** Do not silently comply and do not silently override. A
reversal produces a new ADR that supersedes the old one, by the human, on
purpose.

| # | Title | Status | Decision |
|---|-------|--------|----------|
| [0001](0001-custom-npm-installer-ships-four-tools.md) | Custom npm installer ships four tools | Accepted | `--all` installs Cursor + Claude + Codex + Gemini; bare `npx` stays Cursor-only; skills.sh is skills-only |
| [0002](0002-description-house-budget-320.md) | Description house budget ≤320 chars | Accepted | `validate-skills` errors above 320; spec max 1024 is not the house cap |
| [0003](0003-merge-install-by-default.md) | Merge-install by default | Accepted | Default merges; `--clean` / `--mirror` is opt-in |
| [0004](0004-do-not-submit-official-mcp-registry.md) | Do not submit the Official MCP Registry | Accepted | This pack ships `mcp/*.json.template`, not a server |
| [0005](0005-one-pack-is-skills-commands-agents-rules.md) | One pack is skills + commands + agents + rules | Accepted | Do not split the npm package by artifact type |
| [0006](0006-effort-routing-by-skill-family.md) | Effort routing by skill family | Accepted | `effort: high` for audit/plan/judge/security/architecture/debug, `low` for mechanical work, omitted (medium) for implementation; no prose thinking scaffolds |
| [0007](0007-one-model-effort-routed.md) | One model, effort-routed | Accepted | Retires "plan with a strong model, execute with Composer 2.5"; rule renamed `approved-plan-execution.mdc`; guardrails unchanged |
| [0008](0008-auto-invocable-roster-budget.md) | Auto-invocable roster budget | Accepted; measure superseded by 0010 | `commands/*.md` are `/`-only except an allowlist; skills keep the auto-route |
| [0009](0009-retire-sequential-thinking-server.md) | Retire the Sequential Thinking MCP server | Accepted | Removed from the full template and pins; depth is set with effort |
| [0010](0010-measure-the-skill-listing-like-the-client.md) | Measure the skill listing like the client | Accepted | `validate-skills` counts `- name: description` per listed entry and ratchets `LISTING_MAX_CHARS`; full descriptions on Opus 5.5 need `skillListingBudgetFraction` 0.02 |
| [0011](0011-routing-rule-keeps-only-name-disambiguation.md) | Routing rule keeps only name disambiguation | Accepted | `skill-workflows.mdc` lists only mappings a skill name gets wrong (3,246 → 1,614 bytes); descriptions carry the rest |
| [0012](0012-completion-gate-one-registration-per-host.md) | Completion gate: one registration per host, per-conversation budget | Accepted | `--host=` on each entry; the Claude-config copy stands aside inside Cursor; three follow-ups per conversation while nothing closes; `blocked by:` items and day-old state files do not gate |
| [0013](0013-rename-to-kensaurus-skills.md) | Rename cursor-kenji to kensaurus/skills, plugin `kenji` | Accepted | Repo `kensaurus/skills`, npm `@kensaurus/skills`, plugin `kenji@kenji` in 2.0.0; `renames` map plus installer migration; old package forwards, then is deprecated |
| [0014](0014-workflow-chains-in-metadata.md) | Workflow skills declare their chain in `metadata.chain` | Accepted | One quoted string of space-separated `skills/` slugs in run order; Mushi pipelines read it; `validate-skills` checks every slug |
| [0015](0015-skill-writing-follows-the-2026-10-authoring-guidance.md) | Skill writing follows the 2026-10 authoring guidance | Accepted; decision 2 superseded by 0018 | Trigger clause in every description; neighbors table only where routing overlaps; checklist in every `workflow-*`; `check-reference-toc` gates Contents lists, one-level-deep links and resolving paths; `argument-hint` where arguments are read; `when_to_use` and dated reads stay out |
| [0016](0016-router-skill-and-install-profiles.md) | One command to remember, and install profiles inside the one package | Accepted; default install superseded by 0020 | `/kenji` router skill (user-invoked, not in the listing); `--profile` with `core` plus five sets in `profiles.json`; auto-routing unchanged; trigger evals gate description changes |
| [0017](0017-skills-are-model-neutral-branch-on-effort.md) | Skills are model-neutral; branch on effort, never on a model name | Accepted | No shipped text names a model; a skill cannot read the model, only `${CLAUDE_EFFORT}`; status line shows model and effort; effort levels are re-tuned from evals, not by guess |
| [0018](0018-say-routing-once-and-fit-the-compaction-budget.md) | Say routing once, and fit every skill in the compaction budget | Accepted | Description + one `Neighbors:` line, no table; `SKILL.md` ≤18,000 bytes, worked example ≤600 chars and 5 steps; bold/em-dash tone ratchet; chains load one phase at a time (no `context: fork`); act on a default, ask only about costly forks |
| [0019](0019-declared-dependencies-and-user-only-skills.md) | Installed sets are complete, and user-only skills stay user-only on every host | Accepted | Each profile plus core is closed under `metadata.chain`; a command follows its main skill; user-only skills leave chains and ship `agents/openai.yaml`; unknown installer options are errors; chained workflows keep `.cursor/<workflow>-state.md` |
| [0020](0020-first-install-gets-core.md) | A first install gets core | Accepted | Without `--profile`, a first install gets `core`; a computer with more of the pack keeps getting everything; `--profile all` asks for it |
| [0021](0021-verify-checks-hook-registration.md) | Verify checks that the hooks are registered | Accepted | `--verify` and post-install read `hooks.json` / `settings.json`; exact command match; Claude copy does not count for Cursor; install exits 1 when it cannot register; disabled hooks warn |
| [0022](0022-score-the-pack-by-outcome.md) | Score the pack by outcome, and measure routing text before changing it | Accepted | `eval:score` net improvement + cost per success, guards fail runs; `eval:routing` BM25 picks the `/kenji` index text, floor in `npm test`; descriptions still need live evals; on-demand references for optional phases |
| [0023](0023-cursor-skills-live-in-agents-skills.md) | Cursor's copy of the pack lives in ~/.agents/skills only | Accepted | Grok Build and Cursor 3.35 read ~/.agents/skills; pack moved out of ~/.cursor/skills (backed up); `--no-agents-mirror` keeps the old layout; skills use `<skill-dir>`, never a home path |
| [0024](0024-improve-the-two-skills-that-run.md) | Improve the skills that run, where they run | Accepted; decision 2 superseded by 0030 | `research` makes the change when the same message asks for it; `complete-everything` carries its checks inline and names specialists only as detail; `docs-writer` owns "humanize"; outcome cases for all three |
| [0025](0025-check-what-steers-the-agent.md) | Check what steers the agent, and never call it safe | Accepted | `/audit-agent-safety`: a script that only reads finds places to look, the agent judges them in context; user-only; reports its limits and never says "safe" |
| [0026](0026-a-starter-plugin-for-people-without-a-terminal.md) | A starter plugin for people without a terminal | Accepted | `kenji-starter` in the same marketplace: text only, one skill for a plain chat that adds a check and prescribes nothing, outside the 165; no MCP server |
| [0027](0027-design-complaints-get-checks-and-research-hands-over.md) | Design complaints get a skill of checks, and research hands over | Accepted | Two new skills (self-explaining, immersive) made of checks; `research` names one skill per design complaint; a design award skill lost four tests and became a page of dated facts |
| [0028](0028-run-the-tests-that-reach-the-change.md) | Run the tests that reach the change, and judge the work, not its notes | Accepted | `research` and `complete-everything` find callers and their tests before editing; the judge lists stale notes without another round and re-checks only what changed; a blocking review finding needs proof |
| [0029](0029-only-the-users-words-send-something-live.md) | Only the user's words send something live | Accepted | A live backend is deployed to only after a request to ship or a yes; staging is part of the work; real rows and dropped columns always ask |
| [0030](0030-version-3-installs-less.md) | Version 3 installs less, and only what helped | Accepted | The installer asks about rules and helpers, no ports of Cursor's built-ins in Claude Code, skills kept by blind test; six removed |

## Conventions

- **File:** `docs/adr/NNNN-short-title.md`, numbered sequentially, one page.
- **Statuses:** Proposed → Accepted → Superseded by NNNN / Deprecated.
- **Never edit an Accepted ADR's decision** — supersede it with a new one that
  links back. The history is the point.
- **Same PR:** an ADR lands with the change it records, not afterwards.

## What gets an ADR

Anything an agent could plausibly reverse while "helping": stack and
dependency choices (and the rejected ones), architecture and layering,
conventions with non-obvious rationale, product/scope decisions that shape
code, distribution policy, and reversals of past attempts.

**Not** ADRs: routine implementation, anything a linter or CI gate already
enforces mechanically, TODOs, or meeting notes.
