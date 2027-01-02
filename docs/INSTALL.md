# Install, update, uninstall

The short version is in the [README](../README.md#-install). This page has every option, every folder the installer writes to, and how to undo it. You install `@kensaurus/skills`, named after the company that makes it. The pack itself is called kenji, so the command in your agent is `/kenji`.

| You want to… | Go to |
|:--|:--|
| Choose how many skills you get | [Install a profile](#install-a-profile) |
| See what works in your agent, and where the files go | [Which agents are supported](#which-agents-are-supported) |
| Know what changes on your computer before you run it | [What the installer writes](#what-the-installer-writes) |
| Decide about the rules and the helper scripts | [The two questions](#the-two-questions) |
| Check an install, update it or remove it | [Verify, update, uninstall](#verify-update-uninstall) |
| Fix something that went wrong | [Troubleshooting](#troubleshooting) |

## Install a profile

The full pack is 161 skills. Your agent reads a one-line description of each skill in every session, and a longer list makes it more likely to pick the wrong one. So a first install gets the `core` profile. A computer that already has more of the pack keeps getting all of it. To choose yourself, name a profile:

```bash
npx @kensaurus/skills@latest --list-profiles           # show the profiles
npx @kensaurus/skills@latest --auto --profile core     # the 26 skills of the daily loop
npx @kensaurus/skills@latest --auto --profile web,mobile   # core plus two more sets
npx @kensaurus/skills@latest --auto --profile all      # every skill
npx @kensaurus/skills@latest --recommend "fix flaky tests; speed up the landing page"   # smallest set for your jobs, no writes
```

`--recommend` matches each job to a skill by the words in the descriptions (or takes a skill name as written), then tries every combination of profiles and prints the smallest one that holds them all, with its install command. Check the matches it prints: it is a keyword match, and a job in Japanese or in words the descriptions do not use matches nothing.

The profiles and their sizes are in the [README](../README.md#skill-sets).

A profile installs every skill its workflows need, and a slash command only when the skill it runs is included. `/test` and `/uiux` choose between several skills, so they stay when at least one is there.

A profile install is a merge: skills you installed earlier stay. Add `--prune` to remove this pack's skills that are outside the profile. It removes by folder name and first copies each removed folder to `.kenji-pruned/<timestamp>/` beside the skills folder, so an edit you made in place is not lost. Folders this pack does not ship are never touched. Commands that only point at skills outside the profile are skipped, and `--prune` removes the ones an earlier install left. The lists live in [`profiles.json`](../profiles.json).

## The two questions

Skills, commands and subagents do nothing until you or your agent call them. Two other parts work on their own, so the installer asks about each of them first:

| It asks about | What it is | We recommend |
|:--|:--|:--|
| **Rules** | Short instructions the agent reads in every session, in all your projects, about 2,800 tokens in Claude Code. They tell it to test its work before it says "done", and to ask before it changes a live site or its data. A project's own instructions win over them. | Yes |
| **Helpers** | Small scripts that run on your computer and send nothing anywhere: a [stop check](#the-stop-hook) for Claude Code and Cursor, and for Claude Code [desktop alerts and a status line](#notifications-and-the-status-line). | Yes |

- **We recommend yes, and not everyone agrees.** When we had three AI agents play new users, all three advised against recommending the rules, because they change every project and we have no test that shows a gain. You can try without them and add them later.
- **Answer without being asked:** `--with-rules` or `--no-rules`, `--with-extras` or `--no-extras`. `--yes` takes the recommended answers.
- **For a team:** put the version in the command, for example `npx @kensaurus/skills@3.0.0 --claude --no-rules --no-extras`, so everyone gets the same files.
- **Nobody to ask?** In a script, in CI or when an agent runs the installer, both parts are left out, and the last lines say how to add them.
- **An update asks nothing that you have answered.** What you have is updated. A no stays a no.
- **Changed your mind?** `npx @kensaurus/skills@latest --uninstall --only rules` or `--uninstall --only hooks,statusline` removes one part and leaves the rest.

## Which agents are supported

| Agent | Install with | Skills | Slash commands | Subagents | Rules | Stop hook |
|:------|:-------------|:-------|:---------------|:----------|:------|:----------|
| **Claude Code** | `--claude` | `~/.claude/skills/` | `~/.claude/commands/` | `~/.claude/agents/` | if you say yes: `~/.claude/rules/` (`.md`) | if you say yes, with a Notification hook and a status line, in `~/.claude/settings.json` |
| **Cursor (Grok Build)** | bare command or `--cursor` | `~/.agents/skills/` (see below) | `~/.cursor/commands/` | `~/.cursor/agents/` | if you say yes: `~/.cursor/rules/` (`.mdc`; see below) | if you say yes, in `~/.cursor/hooks.json` |
| **Codex CLI** | `--codex` | `~/.agents/skills/` | no; type `$` or `/skills` to pick a skill (see below) | no | if you say yes: two rules in `~/.codex/AGENTS.md` | not yet: Codex has Stop hooks, but the pack does not register one until it is tested there |
| **Antigravity CLI** | `--antigravity` | `~/.gemini/config/skills/` | each skill is a `/name` command | no | no | no |
| **Gemini CLI** | `--gemini` | `~/.agents/skills/` | portable commands in `~/.gemini/commands/` | no | if you say yes: two rules in `~/.gemini/GEMINI.md` | no |
| **Any agent that reads `SKILL.md`** | `npx skills add kensaurus/skills` | that agent's skills folder | no | no | no | no |

**Why those folders.** Open the part for your agent. Most link to that agent's own documentation.

<details>
<summary><b>Claude Code</b></summary>

- **Claude Code** loads every file in `~/.claude/rules/` in every project, except rules with a `paths:` field, which load only when matching files are open ([Claude Code memory docs](https://code.claude.com/docs/en/memory)).
- **Claude Code plugin.** Instead of the installer, you can run `/plugin marketplace add kensaurus/skills` and then `/plugin install kenji@kenji`. The plugin always brings all 161 skills, and it can't change your settings. Their descriptions are longer than Claude Code's default limit, so the skills you use least show by name only. On a 1M-token session, `"skillListingBudgetFraction": 0.03` in `~/.claude/settings.json` keeps every description. On a 200K one that is not enough: use the installer, which starts with the small `core` set and keeps most descriptions.

</details>

<details>
<summary><b>Cursor (Grok Build)</b></summary>

- **Cursor is now Grok Build**, and its docs moved to docs.grok.com. Its Agents Window reads user skills from `~/.agents/skills/` and `~/.cursor/skills/`, and "for compatibility" also from `~/.claude/skills/` and `~/.codex/skills/`; its Terminal UI reads `~/.agents/skills/` and `~/.grok/skills/` ([skills docs](https://docs.grok.com/build/agents-window/skills)). Cursor 3.35 already reads the same folders. So the installer puts Cursor's copy of the pack in `~/.agents/skills/`, the one folder both surfaces read, and nowhere else (ADR-0023).
- **Coming from a release before 2.18.0.** Those releases also wrote `~/.cursor/skills/`; an install moves those pack folders out, copying each to `~/.cursor/.kenji-pruned/<timestamp>/cursor-skills-moved/` first, and leaves your own skills there alone.
- **Copies of your own skills.** Releases before 2.18.0 also copied your own Cursor skills into `~/.agents/skills/`, where Cursor now sees them twice. An install removes such a copy (keeping it in `~/.agents/.kenji-pruned/<timestamp>/mirror-copies/`) only when the install record shows it made the copy, the original in `~/.cursor/skills/` is identical, and neither Codex nor Gemini is set up on the computer (they read only `~/.agents/skills/`, so for them the copy is the only one).
- **Linked folders.** If you linked `~/.cursor/skills/` and `~/.agents/skills/` to each other to get rid of the duplicates, they are one folder, and the install moves and removes nothing there; folders are compared by what they are, not how a path is spelled. A link where the installer writes a skill is replaced by a real copy, and what the link pointed to is left alone.
- **Names Cursor uses itself.** A folder in `~/.agents/skills/` named like a skill Cursor ships itself (`canvas`, `shell`, `babysit`, and so on) is copied to `~/.agents/.kenji-pruned/<timestamp>/` and removed, because Cursor would show it twice.
- **Seeing a skill twice?** With Claude Code installed too, Grok Build also reads the pack from `~/.claude/skills/`. Its docs do not say how it treats two skills with one name. If you see duplicates, turn off **Include Third-Party Plugins, Skills, and Other Configs** under Settings → Agents → Third-Party Imports. That also stops Grok Build from running Claude Code hooks; the Cursor completion gate in `~/.cursor/hooks.json` keeps working.
- **Cloud Agents.** Only `~/.cursor/skills/` syncs to Cloud Agents, and shared (multiplayer) agents load no personal skills. The pack in `~/.agents/skills/` stays on your machine. For a team, commit the skills you need to the repo's `.agents/skills/` or `.cursor/skills/`. `--no-agents-mirror` puts the pack back in `~/.cursor/skills/` (the old layout); turning sync on then moves it into cloud storage, and `--verify` will report it missing.
- **Rules.** The [rules docs](https://docs.grok.com/build/agents-window/rules) describe project rules in a repo's `.cursor/rules/` and user rules in Customize → Rules. They do not mention `~/.cursor/rules/`, where the installer puts the global rules. If a rule does not seem to apply, copy the `.mdc` file into your project's `.cursor/rules/`.

</details>

<details>
<summary><b>Codex CLI</b></summary>

- **Codex CLI** reads user skills from `$HOME/.agents/skills` ([Codex skills docs](https://developers.openai.com/codex/skills), "Where Codex loads local skills"). It reads global instructions from `~/.codex/AGENTS.md` ([AGENTS.md docs](https://learn.chatgpt.com/docs/agent-configuration/agents-md)). Codex has deprecated custom prompts ([custom prompts page](https://learn.chatgpt.com/docs/custom-prompts)), and a Codex maintainer says they were removed in codex-cli 0.117.0 ([openai/codex#15941](https://github.com/openai/codex/issues/15941)). So the installer no longer writes them. On current Codex, use the skills. For a Codex release older than 0.117.0, add `--codex-prompts`. Codex 0.176.0 and later show the model skill names without descriptions; to let it choose by description, set `omit_skill_descriptions = false` under `[features]` in `~/.codex/config.toml` and restart Codex ([build skills](https://learn.chatgpt.com/docs/build-skills)). The installer prints this hint and does not edit the file.

</details>

<details>
<summary><b>Gemini CLI and Antigravity CLI</b></summary>

- **Gemini CLI** reads user skills from `~/.gemini/skills/` or the `~/.agents/skills/` alias. Within the user tier, the alias takes precedence ([Gemini CLI skills docs](https://geminicli.com/docs/cli/skills/), "Discovery tiers"). It reads global context from `~/.gemini/GEMINI.md` ([GEMINI.md docs](https://geminicli.com/docs/cli/gemini-md)).
- **Antigravity CLI** replaced Gemini CLI for most users in June 2026. It reads user skills from `~/.gemini/config/skills/` ([Antigravity skills docs](https://antigravity.google/docs/skills)) and turns each skill into a `/name` command. `--auto` installs for it when `~/.gemini/config` exists. It is not part of `--all`.

</details>

<details>
<summary><b>The folder that Cursor, Codex and Gemini share</b></summary>

- **Codex and Gemini share one copy in `~/.agents/skills/`.** It is written once per run, and other skills already in that folder are left alone, even by `--clean`.
  - With only `--codex` or `--gemini`, the installer writes just this pack's skill folders.
  - Cursor (Grok Build) reads the same folder, so with Cursor as a target it is still one copy. Only this pack's skill folders are written there; your own Cursor skills are not copied.

</details>

<details>
<summary><b>VS Code, GitHub Copilot, OpenCode and others</b></summary>

- **VS Code and GitHub Copilot.** The root [`plugin.json`](../plugin.json) follows Agent Plugins 1.0.0, so Copilot can add this repo as a plugin marketplace. In VS Code, open `vscode://chat-plugin/add-marketplace?ref=kensaurus%2Fskills`. You get the skills in `skills/`, without commands, subagents, rules, or the hook.
- **Other agents.** The [skills CLI](https://github.com/vercel-labs/skills) copies `SKILL.md` folders into the folder each agent reads, for example GitHub Copilot, OpenCode, or Antigravity CLI. Pass `-g` for your user folder and `-a <agent-id>` for the agent. The IDs are in the skills CLI README under "Supported Agents". Example: `npx skills add kensaurus/skills -g -a github-copilot`. You get the skills in `skills/` only, without commands, subagents, rules, or the hook.

</details>

<img src="screenshots/architecture-light.png" width="100%" alt="Diagram: skills, commands, subagents, rules, and MCP templates go through npx @kensaurus/skills@latest --all into ~/.cursor and ~/.claude (skills, commands, agents, rules), ~/.codex (AGENTS.md, plus skills in ~/.agents) and ~/.gemini (GEMINI.md and commands, plus skills in ~/.agents).">

## What the installer writes

The installer is one Node script, [`bin/install.mjs`](../bin/install.mjs). It has no dependencies or npm lifecycle scripts. It opens no network connection and starts no child processes; `npx` downloads the package before it runs. It writes only under your home directory:

| Path | What | When it exists already |
|:-----|:-----|:-----------------------|
| `~/.claude/skills/<name>/` | One folder per skill | Same-named files are overwritten; the first install keeps a copy of yours (below). Your other skills stay. |
| `~/.agents/skills/<name>/` | Skills for Cursor (Grok Build), Codex and Gemini: one shared copy of this pack's skills | Same as above. `--no-agents-mirror` writes nothing here: Cursor's skills go to `~/.cursor/skills/` instead, and Codex and Gemini get none. |
| `~/.cursor/skills/<name>/` | Only with `--no-agents-mirror`. Otherwise an install moves this pack's folders out of it (backed up); a link left by `--link` is unlinked and what it points to stays | Your own skills there stay, `--clean` included. |
| `~/.cursor/commands/`, `~/.claude/commands/` | Slash commands (`.md`). Claude Code does not get a command whose name is also a skill, because the skill wins there. | Same-named files are overwritten. |
| `~/.cursor/agents/`, `~/.claude/agents/` | Subagent definitions | Same-named files are overwritten. |
| `~/.cursor/rules/`, `~/.claude/rules/` | Only if you say yes: global rules (`.mdc` for Cursor, `.md` for Claude Code) | Same-named files are overwritten. |
| `~/.codex/AGENTS.md`, `~/.gemini/GEMINI.md` | Only if you say yes: two rules, between two marker lines | Your own text stays as it is, and the block goes under it. The old file is copied to `<file>.bak-<timestamp>` first. If the block lost its end mark and was changed too, the run says to look in that copy for text you wrote below it. An unchanged file is not rewritten. |
| `~/.gemini/commands/*.toml` | `plan-mode`, `research`, `fix-issue` | Backed up like `GEMINI.md`. |
| `~/.codex/prompts/*.md` | The same three, only with `--codex-prompts` | Backed up like `AGENTS.md`. |
| `~/.gemini/config/skills/<name>/` | Skills for Antigravity CLI, only with `--antigravity` or when `--auto` finds `~/.gemini/config` | Same-named files are overwritten. Your other skills stay. |
| `~/.claude/kenji-hooks/`, `~/.cursor/kenji-hooks/` | Only if you say yes: `completion-gate.mjs`, the Stop hook script; for Claude Code also `notify.mjs` and `statusline.mjs` | Overwritten. |
| `~/.claude/settings.json`, `~/.cursor/hooks.json` | Only if you say yes: one Stop hook entry, and for Claude Code one Notification hook entry and `statusLine` (only if you have none). For Claude Code, when you install all 161 skills: `skillListingBudgetFraction`, if it is unset | Merged in one write. Your other settings and hooks are kept. A backup is written when the file changes. If the file is not valid JSON, the merge is skipped with a warning. |
| `~/.cursor/mcp.json` | MCP server template | Written only if missing. Never overwritten. |
| `~/.kenji/` | The install record, and `kept/`: copies of your own items that had the same name as this pack's | `--uninstall` puts the copies back and removes them. |

A normal run **merges**: it adds or overwrites this pack's files and does not delete your own. It also removes leftovers that this pack itself renamed or stopped installing, and, for Cursor, the copies described above: duplicates it made itself, and folders named like Cursor's own skills, which it copies aside first. After every write, the installer hash-checks each copied file and checks that the hooks are registered.

**`--clean` is different.** It deletes the whole `skills/`, `commands/`, `agents/`, and `rules/` folders under each targeted `~/.cursor` and `~/.claude`, **your own files in them included**, and then installs fresh. The exception is `~/.cursor/skills/`: it holds only your own skills now, so `--clean` leaves it alone unless you also pass `--no-agents-mirror`. It first copies those folders to `<base>/.kenji-backups/<timestamp>/`, unless you pass `--no-backup`. If one of them is a link, `--clean` stops and changes nothing. It does not touch `AGENTS.md`, `GEMINI.md`, or the Codex and Gemini command files. In `~/.agents/skills/` it removes only this pack's skill folders, copying them to `~/.agents/.kenji-pruned/<timestamp>/clean-skills/` first.

<details>
<summary><b>All installer flags</b></summary>

```bash
npx @kensaurus/skills@latest                   # Cursor only (the default)
npx @kensaurus/skills@latest --auto            # every tool found under ~ (falls back to Cursor)
npx @kensaurus/skills@latest --all             # Cursor + Claude Code + Codex CLI + Gemini CLI
npx @kensaurus/skills@latest --claude --codex  # pick targets; combine freely
npx @kensaurus/skills@latest --with-rules --no-extras    # answer the two questions in advance
npx @kensaurus/skills@latest --claude --with-cursor-skills   # also the 12 skills written for Cursor
npx @kensaurus/skills@latest --only skills,commands      # subset of: skills, commands, agents, rules, hooks, statusline
npx @kensaurus/skills@latest --skill audit-ux  # one skill
npx @kensaurus/skills@latest --profile core    # only some profiles' skills (core is always included)
npx @kensaurus/skills@latest --profile core --prune   # also remove this pack's skills outside the profile
npx @kensaurus/skills@latest --list-profiles   # show the profiles and exit
npx @kensaurus/skills@latest --recommend "<job>; <job>"   # smallest profile set for your jobs, no writes
npx @kensaurus/skills@latest --antigravity     # skills for Antigravity CLI (~/.gemini/config/skills)
npx @kensaurus/skills@latest --codex --codex-prompts  # also write prompts, for Codex CLI before 0.117.0
npx @kensaurus/skills@latest --dry-run         # short preview, no writes; add --verbose for every path
npx @kensaurus/skills@latest --verify          # read-only: files match, hooks registered (add the same target flags)
npx @kensaurus/skills@latest --clean           # delete skills/commands/agents/rules folders first, yours too (backed up)
npx @kensaurus/skills@latest --restore [stamp] # put a --clean backup back (latest if no stamp)
npx @kensaurus/skills@latest --link            # symlink instead of copy, for editing skills in a clone
npx @kensaurus/skills@latest --no-agents-mirror  # old layout: Cursor's skills in ~/.cursor/skills, nothing in ~/.agents/skills
npx @kensaurus/skills@latest --help            # full help
```

From a clone, `./install.sh` with no arguments installs for Cursor and Claude Code. With arguments, it passes them to `node bin/install.mjs`.

</details>

### The Stop hook

The completion gate, [`hooks/completion-gate.mjs`](../hooks/completion-gate.mjs), is registered as a Stop hook in Claude Code and Cursor. It reads the open workspace for `.cursor/burndown-state.md`, the checklist of a `burndown-full` run. (It also still reads the one that `complete-everything` kept before 3.0.0.) It acts only on a checklist that this session wrote or asked for, so a file that came with a repository does nothing. If there is none, or it was last updated more than a day ago, the hook exits without doing anything. Otherwise it sends the agent back to the unfinished items instead of letting it stop. After three follow-ups with no item closed, it gives up. Each run has a 5-second timeout and does not block the agent if it fails.

- **Skip it:** answer no to the helpers, or add `--no-extras`.
- **Remove it later:** `npx @kensaurus/skills@latest --uninstall --only hooks,statusline`. Updates then leave it out.

### Notifications and the status line

Claude Code only. These are merged into `~/.claude/settings.json` in the same single write as the Stop hook.

- **Desktop notifications.** [`hooks/notify.mjs`](../hooks/notify.mjs) is registered as a `Notification` hook for `permission_prompt` (a tool call has waited about six seconds for approval), `idle_prompt` (Claude finished about a minute ago and you have not typed), `agent_needs_input` and `agent_completed` (background sessions). It calls `notify-send` on Linux, `osascript` on macOS and a WinRT toast on Windows, spawns no shell, and always exits 0. If the notifier is missing, nothing happens. Source: [hooks reference](https://code.claude.com/docs/en/hooks).
- **Status line.** [`hooks/statusline.mjs`](../hooks/statusline.mjs) shows model and effort level, folder, branch, context used, session cost, five-hour usage and session name. The context percentage counts toward the auto-compact point, the same number `/context` shows, since Claude Code 2.1.336. The effort is the session's level: a skill's own `effort:` does not show there. It is set only when you have no `statusLine`; your own is never replaced. It runs no commands: the branch is read from `.git/HEAD`, so large repos do not slow it down. Source: [status line docs](https://code.claude.com/docs/en/statusline).
- **Skill-listing budget.** Claude Code shows the model a listing of your skills against 1% of the context window and, over budget, keeps only the names of the least-used ones. The limit grows with the window: about 30,000 characters on a 1M-token session and 6,000 on a 200K one. A full install of this pack goes over, so `skillListingBudgetFraction` is set to `0.03` when it is unset. A value you set is kept. An install of fewer skills leaves the setting alone: `core` is about 5,800 characters, which fits a 1M session and nearly fills the limit of a 200K one. Add `--verbose` to an install to see the listing size against the budget in force. Source: [skills docs](https://code.claude.com/docs/en/skills).
- **Skip them:** answer no to the helpers, or add `--no-extras`. `--only hooks` installs the Stop and Notification hooks without the status line; `--only statusline` installs only the status line. The budget rides with the `skills` group, because that is what fills the listing.
- **Remove them later:** `npx @kensaurus/skills@latest --uninstall --only hooks,statusline`. To remove one of them, delete its entry in `~/.claude/settings.json`: the `hooks.Notification` entry whose command contains `kenji-hooks/notify.mjs`, or the `statusLine` key. With the notification entry gone, `--verify` warns that desktop alerts are off and still passes.

### The stack-specific parts, and how to skip them

These skills and rules were written on React, Next.js, and Supabase projects. Here is what assumes that stack:

| Piece | What it assumes | Loads when |
|:------|:----------------|:-----------|
| `rules/senior-engineer.mdc` | Next.js + React + Supabase defaults: TanStack Query, Zustand, Zod, RLS on every table | Claude Code: only with files under `app/`, `supabase/`, or `next.config.*` open (its `paths:` field). Cursor: when the agent judges its description relevant. Codex and Gemini do not get it. |
| `rules/full-stack-ship-discipline.mdc` | Deploy schema with the feature, and to a live backend only when you asked to ship or said yes; uses Supabase as the worked example | Claude Code, Codex, Gemini: every session (no `paths:` field). Cursor: when the agent judges its description relevant. |
| `rules/project-starter/`, `rules/native-rn-monorepo/` | Per-project rule sets for Next.js/Supabase and React Native | Never installed. Copy them into a project yourself. |
| Skills such as `plan-rls-audit`, `backend-realtime`, `mushi-*` | The tool in their name or description | Only when your request matches |

The other global rules (`verification-before-completion`, `approved-plan-execution`, `skill-workflows`, and for Cursor `shell-first-search`) do not depend on a stack. Codex and Gemini get only `full-stack-ship-discipline` and `verification-before-completion`.

To leave out the global rules, answer no or add `--no-rules`. To drop a single rule, delete its file; the next update puts it back.

## Verify, update, uninstall

**A mistyped option stops the installer.** It prints the closest option and changes nothing.

**Verify.** `npx @kensaurus/skills@latest --verify` plus the target flags you installed with (`--auto`, `--all`, `--codex`, …). It makes no changes. To check an install from an earlier day, name its version instead of `latest`; the install prints the exact line. It fails if a packaged file is missing or differs from the package, and lists each problem. If you added the helpers, it also fails when `~/.cursor/hooks.json` or `~/.claude/settings.json` does not run the stop check. If you left the rules or the helpers out, it says so and passes. Extra files and hooks of your own are allowed. If hooks are registered but switched off (`disableAllHooks`, or a managed policy that allows only its own hooks), or the optional notification hook is gone, it warns and names the file. Line endings are normalized before hashing, so CRLF copies on Windows still match.

**Update.** Run the same install command again, with `@latest` after the package name: `npx @kensaurus/skills@latest --auto`. Without it, `npx` can run an older copy from its cache; the installer's first line names the version that ran. Unchanged files are left as they are, and renamed skills from older releases are removed.

**Roll back.**
- `--clean` runs keep a backup. Restore it with `npx @kensaurus/skills@latest --restore` (Cursor) or `--restore --claude`, plus a stamp from `.kenji-backups/` to pick an older one. The pack folders `--clean` removes from `~/.agents/skills/` are copied to `~/.agents/.kenji-pruned/<timestamp>/clean-skills/`, which `--restore` does not read; a normal install writes them again. When the skills folder being restored is also `~/.agents/skills/` (one linked to the other), `--restore` merges the backup into it instead of replacing it, so skills that are not in the backup stay.
- `AGENTS.md`, `GEMINI.md`, `settings.json`, `hooks.json`, and the Codex/Gemini command files keep `.bak-<timestamp>` copies next to them. Copy one back by hand.
- **Your own skill, command, subagent or rule under one of this pack's names:** the first install copies it to `~/.kenji/kept/<timestamp>/`, prints that it did, and `--uninstall` puts it back. An update replaces this pack's files. If you edited one of them in place, your version is copied there first. The first update from 2.22.0 or older copies every file that changed, because those releases did not record what they wrote; delete the copies if you never edited any.

**Uninstall.** Run the same command with `--uninstall`:

```bash
npx @kensaurus/skills@latest --uninstall               # every agent
npx @kensaurus/skills@latest --uninstall --claude      # one agent; the same target flags as install
npx @kensaurus/skills@latest --uninstall --dry-run     # only show the plan
```

It prints its plan, then asks before it changes anything. Outside a terminal, add `--yes`. Add `--verbose` to list every path.

- **This pack's files and folders** are removed: skills, commands, subagents, rules and the `kenji-hooks` scripts.
- **Files you had before** (`settings.json`, `hooks.json`, `AGENTS.md`, `GEMINI.md`, `mcp.json`) come back byte for byte, and the `.bak-` copies the installer made are removed. If you changed one of those files after the install, only this pack's entries are taken out, and the backups stay.
- **Items of yours that had the same name as this pack's** come back from the copy the first install made. Installs up to 2.22.0 made no copy; there, your other files in such a folder stay, or are copied to `~/.kenji/kept/<timestamp>/` if you have updated since.
- **Files you added to one of this pack's skills** stay where they are. A file of this pack's that you edited is copied to `~/.kenji/kept/<timestamp>/` and removed.
- **Rules you added** to the generated `AGENTS.md` or `GEMINI.md` are copied to `~/.kenji/kept/<timestamp>/` before the file goes.
- **Folders the install created** are removed if they are empty afterwards.
- **One agent at a time:** `~/.agents/skills` is shared by Cursor, Codex and Gemini, so it is cleared only when every one of them that is installed is being uninstalled.

From 2.11.0 the installer keeps a record of what it wrote in `~/.kenji/install-ledger.json`, and `--uninstall` deletes it at the end. An install made before 2.11.0 has no record. Then `--uninstall` removes the files that have this pack's name and content, and takes its entries out of `settings.json` and `hooks.json`, but it can't put back files exactly. A file with our name and other content is copied to `~/.kenji/kept/<timestamp>/` and removed if an older release was installed there, and left alone if not. Installing 2.11.0 or later once over it starts the record.

If the record is there but can't be read, `--uninstall` stops and changes nothing. Run the install again to start a new record, then uninstall. Only one install or uninstall runs at a time; a second one stops.

<details>
<summary><b>By hand, without npx</b></summary>

```bash
# Skills, commands and agents this pack ships (bash; uses a fresh clone for the names)
git clone --depth 1 https://github.com/kensaurus/skills.git /tmp/kenji
for d in /tmp/kenji/skills/*/ /tmp/kenji/skills-cursor/*/; do
  n=$(basename "$d"); rm -rf ~/.cursor/skills/"$n" ~/.claude/skills/"$n" ~/.agents/skills/"$n"
done
for f in /tmp/kenji/commands/*.md; do rm -f ~/.cursor/commands/"$(basename "$f")" ~/.claude/commands/"$(basename "$f")"; done
for f in /tmp/kenji/agents/*.md;   do rm -f ~/.cursor/agents/"$(basename "$f")"   ~/.claude/agents/"$(basename "$f")"; done
```

Then remove what is left:
- the global rules listed in [Rules](REFERENCE.md#rules), from `~/.cursor/rules/` and `~/.claude/rules/`;
- the Stop hook, as described in [The Stop hook](#the-stop-hook), and the Claude Code Notification hook, `statusLine` and `skillListingBudgetFraction`, as described in [Notifications and the status line](#notifications-and-the-status-line);
- `~/.codex/AGENTS.md` and `~/.gemini/GEMINI.md` (or restore a `.bak-` copy);
- the `plan-mode`, `research`, and `fix-issue` files in `~/.codex/prompts/` and `~/.gemini/commands/`.

Leave `~/.cursor/mcp.json` alone if you have edited it.

</details>

To remove the Claude Code plugin, run `claude plugin uninstall kenji@kenji` ([docs](https://code.claude.com/docs/en/plugins/cli-reference#plugin-uninstall)). To remove skills installed by the skills CLI, run `npx skills remove`.

## Troubleshooting

<details>
<summary><b><code>EALLOWGIT</code>: "Fetching packages of type git have been disabled"</b></summary>

npm 12 sets `allow-git` to `none` by default, so it refuses a git address such as `github:kensaurus/skills#v2.17.0`. Install from the npm registry instead, with the version named so a cached older copy is not used: `npx -y @kensaurus/skills@<version> --auto`. To install a tag that is not on npm yet, add `--allow-git=all` to the command that names the git address; it allows git for that one run.

</details>

<details>
<summary><b>Windows: <code>EPERM</code> or <code>EBUSY</code> during install</b></summary>

Another program is holding a file, usually an open editor watching `~/.cursor` or `~/.claude`, or an antivirus scan. The installer retries each file for about 3 seconds, then stops and names the file. Close the editor and run the command again; a merge install is safe to repeat.

</details>

<details>
<summary><b>Windows: line endings (CRLF)</b></summary>

`--verify` normalizes CRLF to LF before hashing text files, so a checkout made with `core.autocrlf=true` verifies cleanly. The repo's `.gitattributes` checks text files out with LF. If `./install.sh` still fails with `$'\r': command not found`, the script was checked out with CRLF line endings: clone again, or run `node bin/install.mjs` with the same arguments. `install.sh` needs bash (Git Bash or WSL); the Node installer does not.

</details>

<details>
<summary><b>"I already have skills, rules, or settings in those folders"</b></summary>

A merge install keeps them. It only overwrites files with the same name as one of this pack's files. Run `--dry-run` first to see the exact list. Hook config files are merged entry by entry, and a backup is written when they change. To keep your own `AGENTS.md` / `GEMINI.md` instead of the merged one, install Codex or Gemini with `--only skills,commands` (or `--only skills`).

</details>

<details>
<summary><b>Codex shows only some skills, or shortened descriptions</b></summary>

Codex lists skills within a budget: 2% of the model's context window, or 8,000 characters when the window is unknown. With many skills installed, it shortens descriptions first and may leave some skills out with a warning ([Codex skills docs](https://developers.openai.com/codex/skills)). To install fewer skills, use `--codex --skill <name>` once per skill. To turn one off, add `[[skills.config]]` with `enabled = false` in `~/.codex/config.toml`. Claude Code has a similar listing budget; add `--verbose` to a `--claude` install to see its current size.

</details>

<details>
<summary><b>Codex: the <code>/prompts:</code> commands are missing</b></summary>

Current Codex releases no longer load `~/.codex/prompts/` (see the links in [Which agents are supported](#which-agents-are-supported)). Use the skills instead: type `$` or run `/skills`.

</details>

<details>
<summary><b>Codex: I set <code>CODEX_HOME</code></b></summary>

The installer always writes `~/.codex/AGENTS.md`. Copy that file into your `CODEX_HOME`. Codex reads `AGENTS.override.md` instead of `AGENTS.md` when that file exists, so check for one. Skills are not affected; Codex reads `$HOME/.agents/skills` either way.

</details>

<details>
<summary><b>Gemini CLI asks before a skill runs</b></summary>

That is how Gemini CLI works: activating a skill asks for consent and grants the skill's folder read access ([docs](https://geminicli.com/docs/cli/skills/)). In a running session, `/skills reload` picks up new skills and `/memory reload` re-reads `GEMINI.md`. The same page says Gemini CLI was replaced by Antigravity CLI for unpaid-tier and Google One users on June 18, 2026. For Antigravity CLI, install with `--antigravity`.

</details>

<details>
<summary><b>A skill does not trigger</b></summary>

Skills are matched against what you say. Name the skill to force it, for example *"use `audit-performance` on this repo"*, or call it directly: `/audit-performance` in Claude Code and Cursor, `$audit-performance` in Codex. Trigger phrases for every skill: [docs/CATALOG.md](CATALOG.md).

</details>

## Upgrading from cursor-kenji

2.0.0 renamed the pack: repo `kensaurus/cursor-kenji` → `kensaurus/skills`, npm `@kensaurus/cursor-kenji` → `@kensaurus/skills`, plugin `cursor-kenji@cursor-kenji` → `kenji@kenji`, slash namespace `/cursor-kenji:` → `/kenji:`. Old GitHub URLs redirect.

<details>
<summary><b>What to run once</b></summary>

| You installed with | Do this once |
|---|---|
| `npx @kensaurus/cursor-kenji` | `npx @kensaurus/skills@latest --all`. The installer moves its Stop hook from `cursor-kenji-hooks/` to `kenji-hooks/` and removes the old copy. |
| `npx skills add kensaurus/cursor-kenji` | `npx skills add kensaurus/skills`. Old installs still update through the GitHub redirect. |
| Claude Code plugin | Existing installs keep loading under the new name. For the clean ID: `/plugin marketplace remove cursor-kenji`, `/plugin marketplace add kensaurus/skills`, `/plugin install kenji@kenji`. |
| A clone | `git remote set-url origin https://github.com/kensaurus/skills.git` |

`CURSOR_KENJI_GATE_STATE_DIR` and `CURSOR_KENJI_DIR` still work; the new names are `KENJI_GATE_STATE_DIR` and `KENJI_SKILLS_DIR`.

</details>
