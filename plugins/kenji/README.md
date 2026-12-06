# kenji core

The daily loop from the kenji skills pack: 31 playbooks to orient, plan, build, fix, review, test and ship, plus 6 subagents.

You do not need to learn the names. Describe the job in your own words, for example "fix this bug and ship it" or "review my changes before the PR", and Claude loads the playbook that fits. Type `/kenji` and the job if you want it to pick for you.

## What it runs and sends

This plugin is text only: playbooks (`skills/`) and subagent definitions (`agents/`). It has no hooks, no scripts and no MCP servers, and the plugin itself sends nothing anywhere. The playbooks ask Claude to run your repository's own commands (tests, typecheck, build), and some ask it to do more:

- run `git push`: `workflow-git-commit`, `workflow-release-prep`
- run `npm publish`: `deploy-verify`
- call deployed URLs with `curl`: `audit-performance`, `debug-error`
- look up current docs (WebFetch, or the Context7 and Firecrawl MCP servers if you connected them): `audit-bundle-size`, `audit-code-review`, `audit-performance`, `audit-security`, `debug-error`, `research`, `test-playwright`, `test-red-team`, `test-unit`, `workflow-housekeep`, `workflow-refactor`

Your Claude permission settings apply to each of these, as they do to anything else Claude runs.

## Playbooks

| Playbook | What it does |
|:--|:--|
| `audit-bundle-size` | Analyse and shrink a web app's JavaScript bundle. Use when "reduce bundle |
| `audit-code-quality` | Detect and fix repo-wide anti-patterns and consistency drift (naming, |
| `audit-code-review` | Review a PR or diff for correctness, security, and maintainability. Use for |
| `audit-performance` | Audit and fix runtime performance (Core Web Vitals, load priority). Use when |
| `audit-security` | Audit and fix app code against OWASP (injection, headers, dependencies). Use |
| `burndown-full` | Drive a planned mechanical change to 100% repo coverage after a run stopped |
| `complete-everything` | Closure mode for one approved plan: finish every open item and connected |
| `debug-error` | Diagnose one bug with hypotheses and runtime evidence before fixing. Use |
| `deploy-verify` | Post-deploy smoke test across browser, Sentry, Supabase, Langfuse, and the |
| `docs-adr` | Create and maintain lightweight Architecture Decision Records as |
| `docs-writer` | Write developer docs: README content, API references, code comments, |
| `handoff` | Compact the current conversation into a handoff document for a fresh agent: |
| `kenji` | Pick and start the right kenji playbook from a plain request. User-invoked |
| `research` | Research current practice with Context7, Firecrawl, and official docs before |
| `test-playwright` | Close the PDCA loop on this session's diff. Headed playwright-cli, fix as |
| `test-red-team` | Red-team a running web, React Native, or Capacitor app. Use when "red team |
| `test-unit` | Write unit and integration tests for a named module or change. Use when |
| `workflow-build-feature` | Build a feature end to end: spec and TDD, implement, unit tests, Playwright |
| `workflow-coding-discipline` | Guardrails for writing, editing, refactoring, or debugging code: surface |
| `workflow-fix-and-ship` | One bug-fix lifecycle: triage, reproduce, debug, regression test, fix, live |
| `workflow-git-commit` | Create one conventional commit from an already-scoped change: stage the |
| `workflow-green-repo` | Drive a repository to a green baseline — typecheck, lint, tests, and build |
| `workflow-grilling` | Interview the user about a plan, decision, or idea one question at a time |
| `workflow-housekeep` | Repository maintenance: sync the README, remove confirmed dead artifacts, |
| `workflow-onboard` | First-contact orientation for an unfamiliar codebase. Use when "I'm new to this repo", |
| `workflow-pr` | Manage an existing PR lifecycle — review, bot feedback, conflicts, |
| `workflow-quality-gate` | Pre-release quality gate across red-team, security, bundle size, |
| `workflow-refactor` | Scoped, behavior-preserving refactor: map dependencies, change structure, |
| `workflow-release-prep` | Take the local working tree to a merge-ready PR against main: review, split |
| `workflow-ship-and-observe` | Take merged, green code to a verified, monitored production release. Use |
| `workflow-spec-tdd` | A spec → plan → TDD loop before writing a line. Use when "spec first", |

## Subagents

| Subagent | What it does |
|:--|:--|
| `code-reviewer` | Review git diff for quality, security, types, and maintainability. Use after writing or modifying code, after git commits, or when user mentions "review", "check my code", or "code quality". |
| `completion-judge` | Independently judge wide/approved work against the request, durable state, full diff, and fresh evidence; return PASS, CONTINUE, or BLOCKED with exact gaps. Use before completion claims for approved plans, broad changes, burndowns, complete-everything, or explicit closure runs. |
| `db-migrator` | Supabase/Prisma migrations, RLS policies, indexes, and schema changes. Use when user mentions "migration", "schema change", "new table", or "database". |
| `debugger` | Diagnose errors, test failures, and unexpected behavior. Use on errors, exceptions, failed tests, console errors, or when behavior does not match expectations. |
| `deploy-checker` | Pre-deploy validation. Use before push to main, before deployments, or when user mentions "deploy", "push to production", "ship it", or "go live". |
| `perf-monitor` | Performance audit when code may affect speed or bundle size. Triggers on "slow", "laggy", "optimize", "bundle size", "fetchpriority", "prerender", "back button slow", or after perf-sensitive changes. |

## Privacy

This plugin collects no data, and kensaurus receives nothing from it: no telemetry, no analytics, no accounts. It is text that Claude reads. What you work on stays between you, Claude, and the services you choose to use, such as your git remote, npm, or the sites a playbook looks up. Those services' own privacy policies apply to them. Questions: kensaurus@gmail.com.

## The full pack

This listing is the core set. The full pack (162 agent skills, slash commands, an opt-in completion hook, Cursor, Codex CLI and Gemini CLI support) installs with `npx @kensaurus/skills --auto`. Source and docs: https://github.com/kensaurus/skills.

Version 2.10.0. License: MIT.
