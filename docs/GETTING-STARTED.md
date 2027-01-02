# Getting started with kenji skills

For people who have never used an agent skill. You don't need to be a programmer to read this page. You do need an AI coding agent on your computer, because that is what does the work. If you only have a chat app, or you never open a terminal, use [Start without a terminal](START-WITHOUT-A-TERMINAL.md) instead.

## What a skill is

An AI coding agent is a program that can read and change the files of an app when you ask it to. Claude Code and Cursor are two of them. Ask one to "fix the login page", and it decides by itself how careful to be: it may test the fix, or it may not.

A **skill** is a recipe for that agent. Somebody has written down what to check first, what to do in which order, what to test, and when to stop and ask you. **kenji skills** is a pack of 167 recipes, and `/kenji` finds the right one for you.

**kensaurus** is the small company that makes it, and **kenji** is the pack. That is why you install `@kensaurus/skills` and then type `/kenji`.

<img src="screenshots/how-it-works.gif" width="100%" alt="A short film in four steps. 1, you type /kenji the login page is broken. 2, kenji finds the written steps for that job among many, here Fix a bug. 3, your AI agent does them in order: make the bug happen, find the cause, fix it, test it again. 4, you see an example report and decide whether it goes live. A skill is a recipe for your AI agent.">

| | You | Your agent |
|:--|:--|:--|
| **1** | Say the job in your own words: `/kenji the login page is broken` | |
| **2** | | Finds the recipe for it and says in one line what you will get |
| **3** | Answer if it asks you something | Does the steps in order |
| **4** | Read the report, and decide what goes live | Tells you what changed, what it checked and what it did not check |

[The same story as one picture](screenshots/how-it-works.png), if you want to print it or send it to somebody.

## What is written in one

<img src="screenshots/skill-anatomy.png" width="100%" alt="What is written in a skill, in five rows: when to use it, the steps in order, what to prove, when to stop and ask, and what to tell you.">

It is a text file, so you can read it before you use it. This is the one for a bug you want fixed and shipped: [workflow-fix-and-ship](../skills/workflow-fix-and-ship/SKILL.md).

A recipe can't force the cook. Your agent can still skip a step or get something wrong, so read its report, above all the part about what was not checked.

## Words you will meet

| Word | What it means |
|:--|:--|
| **Terminal** | The window where you type commands. On Windows it is called PowerShell or Terminal, on a Mac it is Terminal. |
| **Repo** | The folder with all the files of an app, and their history |
| **Test** | A small program that checks whether a part of the app still works |
| **CI** | A service that runs all the tests each time somebody changes the app. "CI is red" means that something failed. |
| **Pull request** | A proposed change that somebody can read before it becomes part of the app |
| **Deploy, ship, go live** | Put the change where real users see it |

---

## Step 1: Have an AI coding agent

You need one of these: [Claude Code](https://code.claude.com), [Cursor](https://cursor.com), Codex CLI, Gemini CLI, or Antigravity CLI. You also need [Node.js](https://nodejs.org) 18 or newer for the install command.

---

## Step 2: Install kenji

```bash
npx @kensaurus/skills@latest --auto
```

That finds the agents on your machine and installs the skills for each one. It asks whether to add two parts that work on their own, the rules and the helper scripts ([what they are](INSTALL.md#the-two-questions)). We recommend yes, and the skills work without them. Then it checks every copied file. Windows works too. To see what it would write first, add `--dry-run`. To check it again later, run `npx @kensaurus/skills@latest --verify --auto`.

**Want more?** A first install gets `core`, the 32 skills that cover the daily loop. The full pack is 162 skills: `npx @kensaurus/skills@latest --auto --profile all`. You can also add `web`, `backend`, `mobile`, `growth`, or `maintain`; `--list-profiles` shows them.

**Skills only** (no `/commands` — Vercel skills CLI, current project by default):

```bash
npx skills add kensaurus/skills
```

Add `-g` to put skills in `~/.cursor/skills`. That CLI's `--all` means “all skills to all agents”, not the same as kenji `--all`.

**Alternative — clone:**

```bash
git clone https://github.com/kensaurus/skills.git
cd skills
./install.sh
```

From a clone you can also run `node bin/install.mjs --all`. That writes to all four tools, so check it with `npx @kensaurus/skills@latest --verify --all`.

**Claude Code as a plugin** (this repo as a marketplace — not the Anthropic community catalog until they list it):

```
/plugin marketplace add kensaurus/skills
/plugin install kenji@kenji
```

---

## Step 3: Restart your agent

Close it and open it again. It reads the skills when it starts.

---

## Step 4: Type `/kenji` and the job

```
/kenji I want to add a way for users to invite friends
```

`/kenji` names the one skill that fits, says in a line what you will get, and runs it. If two fit, it asks you one question first. With no job after it, `/kenji` shows a short menu.

Some first jobs that change nothing, so you can see how it feels:

```
/kenji I'm new to this repo, orient me
/kenji check my app for security problems, only report
/kenji is the README still right? only report
```

How to type it in each agent:

| Agent | Type |
|:------|:-----|
| Claude Code, Cursor, Antigravity CLI | `/kenji` and the job |
| Claude Code, installed as a plugin | `/kenji:kenji` and the job |
| Codex CLI | `$kenji` and the job, or pick it from `/skills` |
| Gemini CLI | Say "use the kenji skill" and the job |

That is all you need. The rest of this page shows a longer session, for people who build apps.

---

## A typical session

The usual failure is the agent building the wrong thing. This loop prevents that.

### 1. Get oriented (new repo only)

```
I'm new to this repo, orient me
```

### 2. Get grilled before any code

```
/grill-me I want to add a referral program
```

The agent interviews you — **one question at a time**, each with a recommended answer:

> *"Should a referral reward fire on signup or on first payment? I'd recommend
> first payment — it prevents signup-farming. Agree?"*

It looks up facts in the codebase and only asks you the decisions. The session ends with a decision log.

### 3. Build from the decisions

```
build the feature from those decisions
```

`workflow-build-feature` takes over: spec → failing test → code → smoke test → PR.

When you ask it to finish a whole plan (`complete everything`), a gate checks the moment the agent tries to stop. This is real output from that gate; only the `agent` line was added:

<img src="screenshots/capture-gate.svg" width="100%" alt="Animated capture of real output. The state file has two open items and the agent says it is done. The Stop hook returns decision: block and lists the two items. Once both are checked, the hook returns an empty object and the agent may stop.">

### 4. Hand off when you stop

```
/handoff finish the referral UI tomorrow
```

You get a compact handoff document saved in `~/handoffs` (never inside the repo), and the command prints its path. Tomorrow, paste that path into a fresh chat.

**The rhythm: orient → grill → build → prove → hand off.**

---

## Phrases that work without `/kenji`

You can also describe the task directly. A few phrases that do a lot of work:

| Type this in chat… | What happens |
|:-------------------|:-------------|
| `build a feature: user notifications` | Spec → TDD → implement → smoke → PR |
| `fix this Sentry error and ship it` | Triage → reproduce → fix → verify → PR |
| `is this ready to ship?` | Adversarial test + security + bundle + perf |
| `prepare this for a PR` | Review dirty tree → commit → push → open PR (does not merge) |
| `monkey-test as guest and logged-in, ticket every real bug, then lock a Playwright pass on the worst ones` | Wander twice → tickets → lock the worst bugs |
| `grill me about this plan` | One question at a time until you're aligned |
| `audit my app's security` | OWASP-style findings with file:line |
| `complete everything` | Close the plan — no parked leftovers |

Full phrase list → [TRIGGER-CHEATSHEET.md](TRIGGER-CHEATSHEET.md). Plan loops (approve before edits) → [PLAN-LOOPS.md](PLAN-LOOPS.md).

---

## Updating

```bash
npx @kensaurus/skills@latest --auto
npx @kensaurus/skills@latest --verify --auto
```

Use the same options you installed with, for example `--claude --profile core`.

The installer merge-overwrites same-name files, hash-checks them, and checks that the completion gate is registered. Extra personal skills are left alone.

Skills-only refresh: `npx skills add kensaurus/skills` (does not update slash commands).

---

## Frequently asked questions

**Do I need to configure anything?**
No, for most skills. Skills that talk to Sentry, Supabase, or Langfuse tell you when they need API keys.

**Will this slow my agent down or cost more?**
A little, and you control it. A skill's full text loads only when it runs. What rides in every request is a one-line description of each installed skill: about 39,000 characters for the full pack. A profile install (`--profile core`) is a small fraction of that. `/kenji` and `/handoff` are not in that listing at all. See [MODEL-AND-EFFORT.md](MODEL-AND-EFFORT.md).

**Does it actually help?**
We test it. The same request goes to the agent with the pack and without it, and a judge model grades each reply. Most cases pass with or without the pack, because current models already handle them. Where they differ, the results are in the README, three runs per case. Every skill is also short enough to stay whole after Claude Code compacts a long session. Details and the real output: [Proof, not promises](PROOF.md).

<img src="screenshots/capture-evals.svg" width="100%" alt="Animated capture of real output from claude plugin eval. The debugging case scores 0.00 without the pack, with judge votes FAIL FAIL FAIL, and 1.00 with it, with PASS PASS PASS. The auth audit and the direct-coding case score 1.00 both ways.">

**Can I remove skills I don't need?**
Yes. `npx @kensaurus/skills@latest --auto --profile core --prune` keeps the core set and removes the rest of this pack's skills, after copying them to a `.kenji-pruned/` backup folder. It removes by folder name, so a skill of yours with a name this pack does not ship is never touched.

**Which AI model should I use?**
Any current one. The skills do not depend on a model. In Claude Code the default (Opus 5.5 at medium effort) suits most work; pick a stronger model or `/effort high` only for the hardest jobs. [MODEL-AND-EFFORT.md](MODEL-AND-EFFORT.md) has a table.

**Can I add my own skills?**
Yes. See [CONTRIBUTING.md](../CONTRIBUTING.md).

**Does this work with Claude, Codex, or Gemini?**
Yes. `npx @kensaurus/skills@latest --all` installs the full pack for Cursor and Claude Code. Codex CLI and Gemini CLI get the skills (in `~/.agents/skills`, the user skills folder both read), and, if you say yes, two rules under your own text in `AGENTS.md` / `GEMINI.md`. Gemini CLI also gets a few portable commands. Which agent gets what: [README](INSTALL.md#which-agents-are-supported). Skills-only: `npx skills add kensaurus/skills`. Claude Code plugin: `/plugin marketplace add kensaurus/skills`. Both hosts read the same skill text. On Claude Code each skill's `effort:` key sets how hard it thinks (audits and plans high, implementation at the session default); other hosts ignore that key and run at the model you pick. See [MODEL-AND-EFFORT.md](MODEL-AND-EFFORT.md).

**Is it free?**
Yes, MIT licensed.

---

## Get help

- [PLAN-LOOPS.md](PLAN-LOOPS.md) — how to chain the 23 planning skills
- [AGENTS.template.md](AGENTS.template.md) — project constitution for your app repo
- [GitHub Issues](https://github.com/kensaurus/skills/issues)
- [GitHub Discussions](https://github.com/kensaurus/skills/discussions)
- [CATALOG.md](CATALOG.md) — full list of skills and trigger phrases

---

## More from @kensaurus

Other apps and tools from the same studio. Full list → [README § More from KENSAURUS](../README.md#more-from-kensaurus).

### Mushi Mushi: why your AI-built app broke, and the fix for your editor

```bash
npx mushi-mushi
npx skills add kensaurus/mushi-mushi
```

`npx mushi-mushi` is the published CLI. `npx skills add` installs its agent skills. Mushi Mushi finds what breaks and where people get stuck in your app, explains why, and hands your editor the fix. Open source. This pack's `mushi-health` and `mushi-integration` skills work with it.

- [kensaur.us/mushi-mushi](https://kensaur.us/mushi-mushi/)
- [github.com/kensaurus/mushi-mushi](https://github.com/kensaurus/mushi-mushi)
