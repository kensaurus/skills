<p align="center"><img src="https://raw.githubusercontent.com/kensaurus/skills/main/assets/logo.png" width="72" height="72" alt="kenji skills logo: a pixel dinosaur head on lime"></p>

# kenji skills

**Say the job. Your AI agent follows the written steps for it.**

[![npm version](https://img.shields.io/npm/v/@kensaurus/skills?style=flat-square&color=cb3837&logo=npm)](https://www.npmjs.com/package/@kensaurus/skills) [![License: MIT](https://img.shields.io/github/license/kensaurus/skills?style=flat-square&color=444)](LICENSE)

## TL;DR

- **What it is:** 167 free recipes, called skills, for AI coding agents such as Claude Code and Cursor. A recipe says what to check, what to test, and when to stop and ask you.
- **The two names:** **kensaurus** is the small company that makes it, and **kenji** is the pack. So you install `@kensaurus/skills`, and in your agent you type `/kenji`.
- **How you use it:** run one command, restart your agent, then type `/kenji` and the job in your own words.
- **Start here:** `npx @kensaurus/skills@latest --claude` (or `--cursor`, `--codex`, `--gemini`). It writes only to your home folder, and `--uninstall` puts everything back.
- **Does it help?** Sometimes, and it costs more to run. On many ordinary jobs a good agent does as well without it. [The numbers](#-does-it-help) say where.
- **New to code, or no terminal?** [Start here instead](docs/START-WITHOUT-A-TERMINAL.md). You only click.

## How it works

<img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/how-it-works.gif" width="100%" alt="A short film in four steps. 1, you type /kenji the login page is broken. 2, kenji finds the written steps for that job among many, here Fix a bug. 3, your AI agent does them in order: make the bug happen, find the cause, fix it, test it again. 4, you see an example report and decide whether it goes live. A skill is a recipe for your AI agent.">

1. **You say the job.** `/kenji the login page is broken`
2. **It finds the recipe.** `/kenji` names the skill that fits, and says in one line what you will get.
3. **Your agent does the steps in order.** For a bug: make it happen, find the cause, fix it, test it again.
4. **You decide.** You get a short report. The skills ask before they touch a live site, real users' data, money or keys.

[The same as one picture](docs/screenshots/how-it-works.png) · [The same in more words, for beginners](docs/GETTING-STARTED.md)

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/install.png" width="28" height="28" alt="" align="absmiddle"> Install

You need [Node.js](https://nodejs.org) 18 or newer.

**1. Look first.** This lists every file it would write, and changes nothing:

```bash
npx @kensaurus/skills@latest --claude --dry-run
```

**2. Install.** Run the line for your agent, then close the agent and open it again:

| You use | Run this | Then type |
|:--|:--|:--|
| **Claude Code** | `npx @kensaurus/skills@latest --claude` | `/kenji` and the job |
| **Cursor** or **Grok Build** | `npx @kensaurus/skills@latest --cursor` | `/kenji` and the job |
| **Codex CLI** | `npx @kensaurus/skills@latest --codex` | `$kenji` and the job |
| **Gemini CLI** | `npx @kensaurus/skills@latest --gemini` | "use the kenji skill" and the job |
| **Antigravity CLI** | `npx @kensaurus/skills@latest --antigravity` | `/kenji` and the job |
| **GitHub Copilot, OpenCode, others** | `npx skills add kensaurus/skills` | the job, in your own words |
| **Several of these** | `npx @kensaurus/skills@latest --auto` | as above |

**3. Try a job that changes nothing:**

```
/kenji I'm new to this repo, orient me
```

**Good to know**

- **You get the 32 everyday skills first.** Claude Code also gets 12 small ones, such as `babysit` and `canvas`, that Cursor already has. Add `--profile all` for all 167, or [pick a set](#skill-sets). A profile is a named set of skills.
- **Your own files stay.** Only files with the same name are replaced, and a copy of yours is kept.
- **Claude Code gets three extras,** written to its settings file, so they work in every project: [a stop check](docs/INSTALL.md#the-stop-hook), [desktop alerts, and a status line if you have none](docs/INSTALL.md#notifications-and-the-status-line). To leave those out, add `--only skills,commands,agents,rules`.
- **To remove it,** run `npx @kensaurus/skills@latest --uninstall`. It lists what goes, asks first, and puts back the files you had.

[Every option, update and uninstall →](docs/INSTALL.md)

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/say.png" width="28" height="28" alt="" align="absmiddle"> What you can ask for

Type `/kenji` in front, as in the install table. Without it, your agent decides for itself, and for some of these it does the job its own way.

| You say | What runs | What you get |
|:--|:--|:--|
| "CI is red, get the tests passing" | [`workflow-green-repo`](skills/workflow-green-repo/SKILL.md) | Each failing check fixed at its cause, then a fresh passing run |
| "Fix this bug and ship it" | [`workflow-fix-and-ship`](skills/workflow-fix-and-ship/SKILL.md) | The bug reproduced, a test for it, the fix, and a pull request |
| "Grill me before I build this" | [`workflow-grilling`](skills/workflow-grilling/SKILL.md) | One question at a time, then a list of what you decided |
| "Build this feature" | [`workflow-build-feature`](skills/workflow-build-feature/SKILL.md) | A short spec, tests, the code, a browser check, and a pull request |
| "I'm new to this repo, orient me" | [`workflow-onboard`](skills/workflow-onboard/SKILL.md) | A short tour of the codebase |
| "Check my app for security problems" | [`audit-security`](skills/audit-security/SKILL.md) | Findings with the file and line, and fixes |
| "This looks stretched on desktop" | [`audit-responsive`](skills/audit-responsive/SKILL.md) | The layout checked and fixed at each screen size |
| "Complete everything in this plan" | [`complete-everything`](skills/complete-everything/SKILL.md) | Every item closed, and a second agent that checks the result |

More phrases: [cheat sheet](docs/TRIGGER-CHEATSHEET.md). Every skill: [catalog](docs/CATALOG.md).

**A real run of the first one,** on a [small demo project](docs/examples/cart-demo/README.md): 21 seconds, $0.30, from 1 of 3 tests passing to 3 of 3. It fixed the code and left the tests alone. Some lines are cut to fit.

<img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/capture-fix.gif" width="100%" alt="Terminal capture of a real run. The user types /kenji CI is red, get the tests passing. The agent picks workflow-green-repo. npm test shows 1 pass and 2 fail. The agent says both failures are real bugs in src/cart.js and that it is fixing the code and leaving the tests alone. One of the two changed lines turns the discount into a percentage. npm test now shows 3 pass and 0 fail.">

## The check that does not take "done" for an answer

Say "complete everything", and the agent keeps its checklist in a file. Each time it tries to stop, a small script reads that file. While items are open, it sends the agent back to work. After three tries with no progress it lets go, so it can't loop forever. It works in Claude Code and Cursor. We have not measured how often an agent would have stopped early without it.

<img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/capture-gate.gif" width="100%" alt="Terminal capture of real output. The checklist file has two open items and the agent says it is done. The stop check answers decision: block and lists the two items. Once both are checked, it returns an empty object and the agent may stop.">

This is real output; only the `agent` line was added. [How it works](docs/articles/completion-gate.md) ([日本語](docs/articles/completion-gate.ja.md)).

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/shield.png" width="28" height="28" alt="" align="absmiddle"> Does it help?

Sometimes. We gave agents the same job with a skill and without it, and compared the results.

| What we tested | With the skill | Without it | Tie |
|:--|--:|--:|--:|
| Version 2.20.0: 148 jobs on real repositories | 55 | 89 | 4 |
| Version 2.21.0: 112 of those jobs again, mostly ones the skill had lost | 56 | 51 | 5 |
| Answers for beginners, with the [starter](docs/START-WITHOUT-A-TERMINAL.md): 24 questions | 19 | 5 | 0 |

- **Why 2.20.0 lost:** long reports, and extra work that nobody asked for. Version 2.21.0 rewrites 159 skills because of that, and is now about even with a good agent on its own.
- **Where it helped:** answers for beginners (the last row), and one job on a small model. In 2.23.0 `research` looks for what else uses the code before it changes it. That kept a nearby feature working in 10 of 15 runs, up from 4 of 15 with the version before. In the runs where the skill loaded, it was 9 of 9, up from 2 of 8. A larger model got it right with both versions.
- **Where it did not:** the design skills from 2.22.0 are about even, and one payment page came out worse. One for design awards lost all four of its tests, so we left it out.
- **What it costs:** in our short test jobs in Claude Code, a run with the pack cost about two to four times as much as one without it. The agent reads the skill and does its checks.
- **What a skill always saves you** is typing the steps, every time.
- **You may not need this pack** if your agent already does the job well when you just ask, or if your jobs are mostly one-line edits.

The first two rows ran in Cursor with a Grok model, one run each way. [How we tested, the older tests, and what this doesn't show →](docs/PROOF.md)

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/inside.png" width="28" height="28" alt="" align="absmiddle"> What's inside

<img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/skill-anatomy.png" width="100%" alt="What is written in a skill, in five rows. When to use it: fix this bug, it is broken; this one line is all your agent reads until the job comes up. The steps, in order: make the bug happen, find the cause, fix it, test it again. What to prove: the bug is gone and the checks were run again after the last change. When to stop and ask: before it touches your live site, real users' data, money or keys. What to tell you: what changed, what was checked, and what was not.">

Besides the 167 skills there are 63 slash commands, 6 subagents, rules, and settings for connecting tools such as Supabase. The skills come from React, Next.js and Supabase projects; most work on any stack. [Reference →](docs/REFERENCE.md)

### Skill sets

Add `--profile` and a name, for example `--profile web,mobile`. Not sure? `npx @kensaurus/skills@latest --recommend "fix flaky tests; speed up the landing page"` names a skill for each job, and writes nothing.

Claude Code gets 12 more with every set.

| Profile | Skills | Installed, with `core` | What it covers |
|:--------|-------:|----------------------:|:---------------|
| `core` | 32 | 32 | Orient, grill, build, fix, review, test, ship. Part of every profile. |
| `web` | 50 | 79 | Design, polish, and audit web front ends |
| `backend` | 36 | 67 | APIs, databases, auth, resilience, LLM features |
| `mobile` | 19 | 51 | React Native, Capacitor, emulators, store readiness |
| `growth` | 24 | 56 | Go to market, onboarding, SEO, pricing, launch copy |
| `maintain` | 29 | 61 | CI gates, dead code, docs sync, agent setup, pack authoring |
| `all` | 167 | 167 | Everything |

<details>
<summary><b>Skill families, with counts</b></summary>

<!-- SKILL-INDEX:START -->

#### Skill families at a glance

| Family | Count | In one sentence |
|:-------|------:|:----------------|
| [Audit — inspect; some then fix](docs/SKILLS.md#audit--inspect-some-then-fix-34) | **34** | Check the codebase: security, UX, analytics, IAP, the skill pack |
| [Plan — audit first, change only after you approve](docs/SKILLS.md#plan--audit-first-change-only-after-you-approve-23) | **23** | Write a fix plan you approve before any code changes |
| [Enhance — improve what already exists](docs/SKILLS.md#enhance--improve-what-already-exists-25) | **25** | Polish UI, forms, motion, SEO, PWA, email deliverability |
| [Design — build something new](docs/SKILLS.md#design--build-something-new-11) | **11** | Create new UI, APIs, emails, themes from scratch |
| [Backend — server & data patterns](docs/SKILLS.md#backend--server--data-patterns-5) | **5** | Auth, caching, queues, realtime, observability |
| [Mobile — React Native / Capacitor](docs/SKILLS.md#mobile--react-native--capacitor-5) | **5** | RN screens, emulators, Capacitor, App Store prep |
| [Data — charts & pipelines](docs/SKILLS.md#data--charts--pipelines-2) | **2** | Charts, dashboards, ETL / cron jobs |
| [Docs — write it down clearly](docs/SKILLS.md#docs--write-it-down-clearly-6) | **6** | READMEs, PRDs, RFCs with a reader-first voice |
| [Housekeeping — consolidate or clear one drifted register](docs/SKILLS.md#housekeeping--consolidate-or-clear-one-drifted-register-5) | **5** | Consolidate one drifted register (gates, backlog, design tokens, dead code) |
| [Workflows — multi-step recipes](docs/SKILLS.md#workflows--multi-step-recipes-22) | **22** | End-to-end recipes (build, fix, ship, green the repo) |
| [Test & QA — prove it works](docs/SKILLS.md#test--qa--prove-it-works-8) | **8** | Unit, Playwright, visual regression, load, red-team |
| [Deploy — ship & verify](docs/SKILLS.md#deploy--ship--verify-2) | **2** | npm release + post-deploy smoke tests |
| [Debug — find & fix what's broken](docs/SKILLS.md#debug--find--fix-whats-broken-3) | **3** | Errors, Sentry, frontend-backend mismatches |
| [Iterate — close the loop after launch](docs/SKILLS.md#iterate--close-the-loop-after-launch-3) | **3** | Post-launch feedback loops and agent-harness iteration |
| [Mushi Mushi — bug triage helpers](docs/SKILLS.md#mushi-mushi--bug-triage-helpers-2) | **2** | Integrate the Mushi Mushi bug-report pipeline |
| [Protocols — session guardrails](docs/SKILLS.md#protocols--session-guardrails-1) | **1** | Keep browser automation from freezing |
| [Authoring — build skills & MCP](docs/SKILLS.md#authoring--build-skills--mcp-2) | **2** | Author new skills or MCP servers |
| [Third-party (upstream-maintained)](docs/SKILLS.md#third-party-upstream-maintained-3) | **3** | Vendored upstream skills (Emil, UI/UX Pro Max, Vercel WIG) |
| [Core & cross-cutting](docs/SKILLS.md#core--cross-cutting-5) | **5** | Close everything, burndown, research, handoff |
| [Cursor IDE skills](docs/SKILLS.md#cursor-ide-skills-12) | **12** | Canvas, hooks, rules, PR splitter, CLI helpers |
| **Total** | **179** | [Every skill, one line each](docs/SKILLS.md) |

_Generated from each skill's `SKILL.md` by `npm run gen:skill-index`. **179 skills.** The full list is [docs/SKILLS.md](docs/SKILLS.md); trigger phrases are in [docs/CATALOG.md](docs/CATALOG.md)._

<!-- SKILL-INDEX:END -->

</details>

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/faq.png" width="28" height="28" alt="" align="absmiddle"> FAQ

<details>
<summary><b>How do skills trigger? How do I force one?</b></summary>

You talk normally. The agent matches your words against each skill's `description`. To force one, name it: *"use `audit-security` on this repo"*. Full trigger list: [docs/CATALOG.md](docs/CATALOG.md).

</details>

<details>
<summary><b>What is the difference between <code>audit-*</code> and <code>plan-*</code>?</b></summary>

`audit-*` skills report findings and stop, unless the skill says it fixes what it finds (`audit-responsive`, `audit-code-quality`, `audit-performance`, `audit-security`, `audit-i18n`, `audit-bundle-size`, `audit-agent-speed`). `plan-*` skills only write a `plan-{name}.md` burndown, and you approve each phase before any code changes. See [docs/PLAN-LOOPS.md](docs/PLAN-LOOPS.md).

</details>

<details>
<summary><b>How many skills, and where do the counts come from?</b></summary>

**167** agent skills in `skills/` plus **12** Cursor-specific skills in `skills-cursor/` (**179** total). Cursor, Codex, Gemini, and the skills CLI get the first set. Claude Code gets both sets. Every count in this README comes from the filesystem: `npm run check:skills` fails CI when a number here drifts, and `npm run fix:skills` rewrites it. The family table is generated by `npm run gen:skill-index`.

</details>

<details>
<summary><b>Do I need React, Next.js, or Supabase?</b></summary>

No. See [The stack-specific parts](docs/INSTALL.md#the-stack-specific-parts-and-how-to-skip-them) for what assumes that stack and how to leave it out.

</details>

<details>
<summary><b>Where do MCP API keys go? Is there an llms.txt?</b></summary>

Copy `mcp/mcp.json.template` to `~/.cursor/mcp.json` and set the environment variables. Never commit real keys ([SECURITY.md](SECURITY.md), [mcp/README.md](mcp/README.md)). Machine-readable docs: [llms.txt](llms.txt).

</details>

<details>
<summary><b>Why not put the steps in my own rules file?</b></summary>

A rules file loads into every session, so it has to stay short. A skill loads only when its job comes up, so the pack can hold 167 of them.

</details>

<details>
<summary><b>What are the known gaps?</b></summary>

- `debug-error` and `workflow-onboard` rarely load from a plain request: the agent does the job itself. To be sure of the skill, type `/kenji` and the job ([known misses](evals/README.md#known-misses)).
- The pack is not on the Cursor Marketplace. We applied on 2026-09-09 and are waiting for review.
- The Claude chat app can't install the full pack. It can install the [starter](docs/START-WITHOUT-A-TERMINAL.md).

</details>

## <img src="https://raw.githubusercontent.com/kensaurus/skills/main/docs/screenshots/icons/contrib.png" width="28" height="28" alt="" align="absmiddle"> Contributing

```bash
mkdir -p skills/my-skill && $EDITOR skills/my-skill/SKILL.md
npm test   # spec validation, counts, index, routing ratchet, install tests, dead-code check
```

Each skill must pass [Agent Skills spec](https://agentskills.io/specification) validation (`npm run validate:skills`): `name` matches the folder, `description` is at most 320 characters, and the body is under 500 lines and 18,000 bytes. A worked example stays under 600 characters, and each skill names its neighbors once ([ADR-0018](docs/adr/0018-say-routing-once-and-fit-the-compaction-budget.md)). See [CONTRIBUTING.md](CONTRIBUTING.md), the [documentation index](docs/README.md), [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md), and [docs/TRIGGER-CHEATSHEET.md](docs/TRIGGER-CHEATSHEET.md). Releases: [docs/PUBLISHING.md](docs/PUBLISHING.md).

Questions and ideas: [Discussions](https://github.com/kensaurus/skills/discussions). Bugs: [Issues](https://github.com/kensaurus/skills/issues).

## More from KENSAURUS

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="https://tsumagoi.kensaur.us/apple-touch-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Tsumagoi Work&amp;Camp</b> · A 24-hour mountain lounge, run by us.<br>
      <sub><a href="https://tsumagoi.kensaur.us/reserve?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Book a stay</a> · <a href="https://tsumagoi.kensaur.us/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/doryoku-meter/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
    <td width="50%" valign="top">
      <img src="https://kensaur.us/mushi-mushi/docs/apple-touch-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Mushi Mushi</b> · The bug button for apps built with AI.<br>
      <sub><a href="https://kensaur.us/mushi-mushi/docs/demo/diagnosis?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">See a sample diagnosis</a> · <a href="https://kensaur.us/mushi-mushi/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://github.com/kensaurus/mushi-mushi">GitHub</a> · <a href="https://kensaur.us/notes/mushi-mushi/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://raw.githubusercontent.com/kensaurus/lazycow-studio/main/server/brand/icon-192.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Lazycow Studio</b> · Turns your own footage into reels and books the posts; you only approve.<br>
      <sub><a href="https://github.com/kensaurus/lazycow-studio/releases">Download</a> · <a href="https://github.com/kensaurus/lazycow-studio">GitHub</a> · <a href="https://kensaur.us/notes/lazycow-studio/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
    <td valign="top">
      <img src="https://solo-boss.kensaur.us/apple-touch-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Solo Boss</b> · Bookkeeping through to tax filing, for one-person companies.<br>
      <sub><a href="https://solo-boss.kensaur.us/why?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Why it exists</a> · <a href="https://solo-boss.kensaur.us/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/solo-boss/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://kensaur.us/tsumagoi-plan/cabbage-icon.svg" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Ranch Plan</b> · The business plan behind Tsumagoi Work&amp;Camp.<br>
      <sub><a href="https://kensaur.us/tsumagoi-plan/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family#gallery">Before and after</a> · <a href="https://kensaur.us/tsumagoi-plan/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a></sub>
    </td>
    <td valign="top">
      <img src="https://kensaur.us/daily-reports/favicon.svg" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Project Ledger</b> · A daily work log for a team’s projects.<br>
      <sub><a href="https://kensaur.us/daily-reports/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://kensaur.us/skin-analysis/apple-touch-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Skin Analysis</b> · Skin scores and care tips from one selfie.<br>
      <sub><a href="https://kensaur.us/skin-analysis/capture/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Take the selfie</a> · <a href="https://kensaur.us/skin-analysis/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a></sub>
    </td>
    <td valign="top">
      <img src="https://kensaur.us/project-flow/favicon.svg" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>ProjectFlow</b> · Projects, estimates, invoices and delivery in one place.<br>
      <sub><a href="https://kensaur.us/project-flow/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://kensaur.us/glot-it/icon-512.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>glot.it</b> · A Thai learning app with an AI tutor.<br>
      <sub><a href="https://kensaur.us/glot-it/features/tone-ear/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">60-second tone test</a> · <a href="https://apps.apple.com/us/app/glot-it/id6761582648">App Store</a> · <a href="https://play.google.com/store/apps/details?id=com.glotit.app">Google Play</a> · <a href="https://kensaur.us/glot-it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/glot-it/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
    <td valign="top">
      <img src="https://kensaur.us/cheezu/assets/apple-touch-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Cheezu</b> · Every guest gets a disposable camera.<br>
      <sub><a href="https://kensaur.us/cheezu/guides/partner-photos?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Better photos of your partner</a> · <a href="https://apps.apple.com/app/help-her-take-photo/id6762513666">App Store</a> · <a href="https://play.google.com/store/apps/details?id=com.kensaurus.helphertakephoto">Google Play</a> · <a href="https://kensaur.us/cheezu/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/help-her-take-photo/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://kensaur.us/yen-yen/apple-icon.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>yen-yen</b> · A shared household money book, no bank login.<br>
      <sub><a href="https://kensaur.us/yen-yen/kakeibo?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">What kakeibo is</a> · <a href="https://apps.apple.com/app/id6764548441">App Store</a> · <a href="https://play.google.com/store/apps/details?id=app.yenyen">Google Play</a> · <a href="https://kensaur.us/yen-yen/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/yen-yen/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
    <td valign="top">
      <img src="https://kensaur.us/the-wanting-mind/pwa-512x512.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>the wanting mind</b> · A book about why we want, free to read online.<br>
      <sub><a href="https://kensaur.us/the-wanting-mind/en/preface?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Start with the preface</a> · <a href="https://apps.apple.com/us/app/the-wanting-mind/id6761361305">App Store</a> · <a href="https://play.google.com/store/apps/details?id=us.kensaur.thewantingmind">Google Play</a> · <a href="https://kensaur.us/the-wanting-mind/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/the-wanting-mind/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="https://talk.kensaur.us/pwa-192.png" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>lets-talk</b> · Score a tense text before you send.<br>
      <sub><a href="https://talk.kensaur.us/advise?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Try it as a guest</a> · <a href="https://apps.apple.com/app/id6799392790">App Store</a> · <a href="https://play.google.com/store/apps/details?id=us.kensaur.howtotalktogirls">Google Play</a> · <a href="https://talk.kensaur.us/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/lets-talk/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
    <td valign="top">
      <img src="https://kensaur.us/hear-hear/favicon.svg" width="56" height="56" alt="" align="left" style="margin-right:12px">
      <b>Hear, Hear</b> · Live transcription in your browser, no account (prototype).<br>
      <sub><a href="https://kensaur.us/hear-hear/recording/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Start recording</a> · <a href="https://kensaur.us/hear-hear/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Web</a> · <a href="https://kensaur.us/notes/hear-hear/en/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=kensaurus-family">Story</a></sub>
    </td>
  </tr>
</table>

All apps on Google Play: [kensaurus developer page](https://play.google.com/store/apps/developer?id=kensaurus). Everything else: [kensaur.us](https://kensaur.us/?utm_source=github&utm_medium=readme&utm_campaign=kensaurus-family).

The list comes from https://kensaur.us/apps.json. `npm run sync:family` rewrites it; do not edit it by hand.

---

<p align="center">
  <strong>MIT License</strong> · Apache-2.0 portions noted in <a href="NOTICE">NOTICE</a><br/>
  <em><a href="https://github.com/kensaurus">@kensaurus</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="https://github.com/kensaurus/skills/discussions">Discussions</a></em>
</p>
