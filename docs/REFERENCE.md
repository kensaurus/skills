# What's in the pack

The skills are listed by family in the [README](../README.md#-whats-inside) and one by one in [SKILLS.md](SKILLS.md). This page covers the rest: how a playbook works, the commands, subagents, MCP templates and rules.

## How one request lifts the repo

<img src="screenshots/ladder-light.png" width="100%" alt="Each step leaves the repo one rung higher. Orient: ask first, the repo gains a decision log. Assess: prove the gap, the repo gains a failing test. Change: smallest fix, the repo gains a readable diff. Prove: run the gates, the repo gains evidence. Ship: PR and watch, the repo gains a release that stayed up.">

Every playbook follows the same five steps. It assesses before it changes anything, and proves the result before it ships.

| Rung | What runs | What the repo gains |
|:-----|:----------|:--------------------|
| **Orient** | `workflow-onboard`, `/research` | A decision log |
| **Assess** | `audit-*`, `plan-*`, `/grill-me` | A failing test, or a plan you approve |
| **Change** | `design-*`, `enhance-*`, `backend-*`, `housekeep-*` | A diff you can read in one sitting |
| **Prove** | `test-*`, `complete-everything`, `completion-judge` | Evidence, not a claim |
| **Ship** | `workflow-ship-and-observe`, `deploy-*`, `debug-*` | A release that stayed up |

Each rung of the ladder also carries one experience check, so the work keeps the user's flow in view. The codes are in [EXPERIENCE-LENSES.md](EXPERIENCE-LENSES.md).

| Rung | Experience check |
|:-----|:-----------------|
| **Orient** | Name the journey and the user's intent in one sentence of their words. Note what the screen makes the user do and who it assumes. |
| **Assess** | Tag each finding with an experience code and evidence, trace it from FE to DB, and give each suspected cause a test that could prove it wrong. |
| **Change** | Meet the action's [experience contract](EXPERIENCE-CONTRACT.md) if it has one. Prefer the highest repair step that works. Do not break a learned habit or hide a seam the user judges by. |
| **Prove** | Walk the journey again: the user gets back into their flow, and the test that could disprove the cause has run. |
| **Ship** | Explain the change in the user's words, announce anything that moves a learned habit, and tell the reporter "fixed" only once it is live. |

The 23 `plan-*` skills audit first and wait for your approval. See [docs/PLAN-LOOPS.md](PLAN-LOOPS.md).

<img src="screenshots/pieces-light.png" width="100%" alt="The pieces, with their counts: skills, a playbook for one job; commands, type slash in chat; subagents, one task peeled off; rules, house rules always on; MCP templates with pinned servers; Cursor skills; one opt-in stop hook.">

- **Skills** start from a plain request.
- **Commands** start with `/`.
- **Subagents** take one task in a separate context.
- **Rules** are standing instructions the agent loads.
- **MCP templates** pin exact server versions against [package-hallucination attacks](https://labs.cloudsecurityalliance.org/research/csa-research-note-slopsquatting-ai-supply-chain-20260419-csa/).

`skills-cursor/` holds Cursor's own built-in skills, ported so Claude Code can use them. The installer adds them for Claude Code only when you ask with `--with-cursor-skills`, because several do nothing outside Cursor. Every skill follows the [Agent Skills spec](https://agentskills.io/specification), and `npm test` checks all of them on every change.

## What the skills can ask your agent to run

The skills are text, so they run nothing by themselves. Your agent runs what they ask for, under its own permission settings. Beyond reading and editing your repo and running its own scripts, skills and subagents can ask it to do the following. The number is how many of them mention it.

<!-- ACTIONS:START (npm run fix:launchers writes this list) -->
- push commits with `git push` (3)
- open and update pull requests with the GitHub CLI (`gh`) (6)
- publish packages with `npm publish` (2)
- install, update or audit dependencies (npm, pip, cargo, go, bundler) (20)
- download and run npm tools with `npx`, each at a fixed version (`@capgo/capgo-sec`, `@langfuse/cli`, `@lhci/cli`, `@modelcontextprotocol/inspector`, `@next/codemod`, `@playwright/cli`, `bundle-phobia-cli`, `jscpd`, `knip`, `lighthouse`, `npm-check-updates`, `remove-unused-vars`, `serve`, `shadcn`, `source-map-explorer`) (32)
- drive a real browser with `playwright-cli`, and keep its sign-ins in a profile folder under your home folder (33)
- control an Android device or emulator with `adb` (7)
- send requests to your app or site with `curl` (8)
- send test attacks (injection, access-control and login probes) to an app you own or are authorized to test (2)
- query or change a Supabase project, through its MCP server if you connected it or the `supabase` CLI (17)
- read Sentry issues, through its MCP server if you connected it (18)
- use a Langfuse project: read its traces, scores and prompts, and create prompt versions (2)
- read `.env` files: which variables exist, and test sign-ins kept there (41)
- check a live deployment, and roll it back if it fails (16)
- look up current docs (web search and fetch, or the Context7 and Firecrawl MCP servers if you connected them) (23)
- save a summary of the current conversation in a `handoffs` folder in your home directory, when you ask for a handoff (1)
- write progress files in the repo (`.cursor/*-state.md`) (14)
<!-- ACTIONS:END -->

Tools your project installs itself, such as `vitest`, `eslint` and `expo`, are called with `npx --no`, which never downloads them.

## Commands

There are 63 slash commands. Claude Code and Cursor get all of them. Codex and Gemini get the portable ones in `commands-portable/`.

| Command | When | What |
|:--------|:-----|:-----|
| `/burndown-full` | A refactor stopped early | Drive the plan to 100% repo coverage with a verification gate |
| `/complete-everything` | A plan marked done with deferrals | Close planned, parked, and discovered work; run the test ladder |
| `/green-repo` | Whole-repo debt cleanup | Drive typecheck, lint, test, and build to green |
| `/ship-and-observe` | Deploy to production | Verify the live revision, watch the window, roll back if needed |
| `/feedback-to-closure` | Reports, QA, Sentry | Dedupe into tickets, fix, verify in production |
| `/plan-mode` | Before coding | Research + approved plan (`/plan` is the host mode switch) |
| `/commit` · `/pr` · `/fix-issue [#]` | Git flow | Lint and commit · push and open PR · issue to fix to PR |
| `/debug-issue` · `/review-code` · `/test` | Quality | Runtime evidence · review · route to the matching test skill |
| `/research` · `/readme` · `/refactor` · `/update-deps` | Maintenance | Doc research · README sync · modular split · safe dep updates |
| `/uiux` · `/readability` · `/responsive-audit` · `/instant-nav` | UI | Design system · reading load · breakpoints · instant navigation |
| `/deadcode` | Unused files, exports, deps | Knip baseline, then delete by category behind a shrink-only ratchet |
| `/gtm` · `/gtm-weekly` · `/launch-kit` | Growth | GTM plan and loop · weekly review · launch copy from verified claims |
| `/skill-conflicts` · `/mcp-guide` | Pack hygiene | Overlapping triggers · MCP tool reference |
| `/*-plan` (23 aliases) | Audit before changing | Thin pointers to the `plan-*` skills; audit and plan only |

RN monorepo bundle: copy `commands/native-rn-monorepo/` and `rules/native-rn-monorepo/` into your project (iOS builds on CI). Full command list → [docs/CATALOG.md](CATALOG.md).

## Subagents

There are 6 subagents:

| Agent | Triggers on | Output |
|:------|:------------|:-------|
| `code-reviewer` | "review", code changes | Quality, security, types |
| `debugger` | Errors, exceptions | Root cause + fix |
| `db-migrator` | "migration", "new table" | SQL, RLS, indexes |
| `deploy-checker` | "deploy", "ship it" | Pre-deploy validation |
| `perf-monitor` | "slow", "optimize" | Perf audit |
| `completion-judge` | A closure claim | PASS / CONTINUE / BLOCKED against plan, state, diff, and fresh evidence |

## MCP server templates

```bash
cp ~/skills/mcp/mcp.json.template ~/.cursor/mcp.json      # essential 3
cp ~/skills/mcp/mcp-full.json.template ~/.cursor/mcp.json  # every server below
```

The installer writes the essential template to `~/.cursor/mcp.json` only when that file does not exist. Set `FIRECRAWL_API_KEY`, `CONTEXT7_API_KEY`, `SUPABASE_ACCESS_TOKEN`, and `SUPABASE_PROJECT_REF` in your environment. The Slack and Notion entries in the full template still use `YOUR_*` placeholders. Never commit real keys ([SECURITY.md](../SECURITY.md)). Setup → [mcp/README.md](../mcp/README.md).

| Tier | Servers | Keys? |
|:-----|:--------|:------|
| Essential | Firecrawl, Context7, Supabase | Firecrawl + Context7 + Supabase |
| Dev | GitHub, GitHub Official, Playwright, Postgres, Memory, Chrome DevTools | PAT / conn string |
| Cloud | AWS Lambda, S3, CloudWatch, Redis | AWS profile / URL |
| Productivity | Slack, Notion | Bot token / API key |

## Rules

Global rules the installer writes: `verification-before-completion.mdc` (always on), `approved-plan-execution.mdc`, `full-stack-ship-discipline.mdc`, `senior-engineer.mdc`, `shell-first-search.mdc`, `skill-workflows.mdc`. Codex and Gemini get all of them merged into one file, except `skill-workflows`. Stack assumptions and how to skip them: [The stack-specific parts](INSTALL.md#the-stack-specific-parts-and-how-to-skip-them). Model and effort routing: [docs/MODEL-AND-EFFORT.md](MODEL-AND-EFFORT.md).

Per-project rules for a Next.js + Supabase app are never installed globally. Copy them in yourself:

```bash
cp ~/skills/rules/project-starter/*.mdc your-project/.cursor/rules/
```

| Rule | Enforces |
|:-----|:---------|
| `supabase.mdc` | Typed clients, RLS, migrations |
| `typescript.mdc` | No `any`, Zod, ActionResult |
| `components.mdc` | Primitives, Server Components, a11y |
| `tailwind.mdc` | Tokens, mobile-first |
| `data-fetching.mdc` | TanStack Query, RSC prefetch, `'use cache'` |
| `web-performance.mdc` | LCP priority, INP yield, bfcache, budgets |
| `git.mdc` | Conventional commits, no secrets |

**Project constitution:** copy [docs/AGENTS.template.md](AGENTS.template.md) into your app repo as `AGENTS.md`.

Plan → apply pairs: `plan-uiux-unification` → `housekeep-design`; `plan-dead-code` → `housekeep-dead-code`; `plan-gtm` → `workflow-gtm`. The plan half audits and stops. The apply half changes the repo only against a list you approved. Third-party skills are prefixed `thirdparty-*` and carry an `ATTRIBUTION.md` → [docs/THIRD-PARTY-SKILLS.md](THIRD-PARTY-SKILLS.md).

## Shell helpers and repository layout

```bash
source ~/skills/shell-aliases/cursor-helpers.sh
```

`newskill <name>` · `lsskills` · `cursor-sync` · `cursor-dev` · `newrule <name>` · `newagent <name>` · `gc <type> <msg>` · `gp`. Definitions in [shell-aliases/cursor-helpers.sh](../shell-aliases/cursor-helpers.sh) (clone only).

```
skills/
├── skills/             # 167 Agent Skills (SKILL.md each)
├── skills-cursor/      # Cursor's built-in skills, ported for Claude Code
├── commands/           # 63 slash commands
├── commands-portable/  # commands ported to Codex and Gemini
├── agents/             # 6 subagents
├── hooks/              # Stop hook, Claude Code Notification hook and status line
├── rules/              # global rules + per-project bundles
├── mcp/                # MCP templates and pinned versions
├── docs/               # SKILLS, CATALOG, PLAN-LOOPS, GETTING-STARTED, …
├── notepads/           # context templates (clone only)
├── shell-aliases/      # bash helpers (clone only)
├── scripts/            # validators, count and index checks, install tests
└── bin/install.mjs     # the installer
```

