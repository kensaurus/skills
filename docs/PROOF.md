# Proof: what the tests say

**Short answer:** for most jobs we tested, Claude Code did as well or better without the skill, and for less money. We removed the six skills that lost twice. For the rest, a skill saves you typing the steps; we can't promise a better result.

## Version 3: every everyday skill against plain Claude Code

On 2 January 2027 we tested 25 of the 32 skills in the core set. (The other seven need a browser, a build, a deploy or a conversation, or only point to other skills.)

**How it worked.** The same job went to Claude Code twice, each time in a fresh copy of the same small app: once with `/skill-name` in front and the core set installed, once without the pack. The model was Claude Sonnet. Where a job had hidden checks, they ran first. If both sides passed the same number, or the job had no checks (35 of the 77 pairs), a second model compared the two without knowing which was which, twice, with the order swapped. If its two answers disagreed, we called it a tie. We wrote the rule for dropping a skill before the first run.

| | Skill better | Plain better | Tie | Cost with | Cost without |
|:--|--:|--:|--:|--:|--:|
| Round 1: 25 skills as they were in 2.24 | 12 | 33 | 4 | $12.28 | $5.40 |
| Second test: 14 of them, rewritten as short checks, on an app and jobs they had never met | 11 | 13 | 4 | $9.27 | $5.94 |

**What we did with it.** The 14 skills that won nothing and lost at least once in round 1 were rewritten as short lists of checks and tested again. Six won nothing again and lost at least once, so they left the pack. Eight won at least one pair and stayed.

<details>
<summary><b>Result for each skill</b> (won-lost-tied, and the average cost of a run in its last test)</summary>

| Skill | Round 1 | Second test | With | Without | Now |
|:--|:-:|:-:|--:|--:|:--|
| `audit-code-quality` | 1-0-1 | – | $0.25 | $0.13 | kept |
| `audit-code-review` | 0-2-0 | 1-1-0 | $0.33 | $0.21 | kept, rewritten |
| `audit-performance` | 0-1-0 | 2-0-0 | $0.27 | $0.13 | kept, rewritten |
| `audit-security` | 0-2-0 | 0-1-1 | $0.28 | $0.22 | removed |
| `burndown-full` | 1-1-0 | – | $0.17 | $0.10 | kept |
| `complete-everything` | 0-2-0 | 0-1-1 | $1.25 | $0.66 | removed |
| `debug-error` | 0-2-0 | 0-2-0 | $0.20 | $0.13 | removed |
| `docs-adr` | 0-2-0 | 0-2-0 | $0.15 | $0.10 | removed |
| `docs-writer` | 1-1-0 | – | $0.13 | $0.07 | kept |
| `research` | 1-1-0 | – | $0.15 | $0.09 | kept |
| `test-red-team` | 1-1-0 | – | $1.33 | $0.32 | kept |
| `test-unit` | 0-2-0 | 2-0-0 | $0.29 | $0.18 | kept, rewritten |
| `workflow-build-feature` | 2-0-0 | – | $0.26 | $0.10 | kept |
| `workflow-coding-discipline` | 0-2-0 | 1-0-1 | $0.17 | $0.14 | kept, rewritten |
| `workflow-fix-and-ship` | 1-1-0 | – | $0.26 | $0.10 | kept |
| `workflow-git-commit` | 2-0-0 | – | $0.09 | $0.06 | kept |
| `workflow-green-repo` | 0-2-0 | 1-0-1 | $0.21 | $0.15 | kept, rewritten |
| `workflow-grilling` | 0-0-2 | – | $0.13 | $0.07 | kept |
| `workflow-housekeep` | 0-2-0 | 0-2-0 | $0.28 | $0.24 | removed |
| `workflow-onboard` | 0-1-1 | 1-1-0 | $0.16 | $0.20 | kept, rewritten |
| `workflow-pr` | 1-1-0 | – | $0.09 | $0.06 | kept |
| `workflow-quality-gate` | 0-2-0 | 2-0-0 | $0.38 | $0.20 | kept, rewritten |
| `workflow-refactor` | 0-2-0 | 1-1-0 | $0.29 | $0.20 | kept, rewritten |
| `workflow-release-prep` | 0-2-0 | 0-2-0 | $0.37 | $0.21 | removed |
| `workflow-spec-tdd` | 1-1-0 | – | $0.17 | $0.12 | kept |

</details>

**Where the plain agent won.** Mostly because the skill made it do or write more than was asked: extra files, a longer report, a rule nobody requested. On the hidden checks the two sides were usually equal.

**A new skill that did not make it.** We also wrote a skill for articles: check the facts, cut AI phrases, keep people reading. A separate agent wrote four jobs for it. It lost all eight pairs ($1.76 against $1.22). It rewrote a draft when only a fact check was asked for, and it added claims the notes did not support. It is not in the pack. Just ask for the article.

**What this does not show.**

- Two pairs per test is very few. "Won 2-0" is not proof that a skill helps, and a lost pair can be bad luck. The rule filters out skills that never win; it does no more.
- The two rows can't be compared. The second test holds only skills that had lost, on another app with other jobs, so it does not prove that the rewrites made them better.
- These were small jobs on two small apps, with one model. Long jobs, other models and other agents may differ.
- The setup blocked some commands, and the side with the skill ran into that more often (130 times against 65 in round 1, 72 against 45 in the second test). That may have cost it some pairs.
- We repaired the judge once after seeing round 1, because hiding skill names had damaged some texts. All 49 pairs were judged again.
- A second round was thrown away unread: the same author had written the skills and the jobs, and the skills gave away the answers. A separate agent then wrote new jobs. It had seen the skills' names and one-line descriptions, not their text.
- Removing six skills changed a few lines in those that named them. `workflow-fix-and-ship` lost its separate debugging step that way. Those lines were not tested again.
- **The other skills, about 135, have not been tested this way.** They are in the optional sets, and they are untested, not proven.

**What others found.** One study of 98 public skills found no statistically significant effect for 92 of them on software jobs ([SWE-Skills-Bench](https://arxiv.org/abs/2603.15401)). Another, with skills picked for its 87 tasks, saw the share of solved tasks rise from 33.9% to 50.5%, most with short, focused skills ([SkillsBench](https://arxiv.org/abs/2602.12670)). Both fit what we saw: a skill helps when it holds something the agent would otherwise miss.

## See what it costs you

- **In Claude Code, type `/usage`.** On a subscription it shows the share of your recent use that came from each skill, subagent and plugin. The numbers are estimates from this computer. A share is not a saving: it does not tell you what the job would have cost without the skill.
- **To know whether a skill pays off, run the job both ways.** With this repository checked out, `claude plugin eval` runs a case with and without the pack, and `npm run eval:score` prints the cost of each success on both sides.
- We found no honest way to show "you saved X" while you work. That number needs the run that did not happen.

---

# Older tests

These are kept as they were written. Some name skills that are no longer in the pack.

## Short task evals, December 2026

Six task evals send the same request with the pack and without it, and a judge model votes three times on each reply. The capture is an excerpt of real output from one run on 2026-12-05.

<img src="screenshots/capture-evals.svg" width="100%" alt="Animated capture of real output from claude plugin eval. The debugging case scores 0.00 without the pack, with judge votes FAIL FAIL FAIL, and 1.00 with it, with PASS PASS PASS. The summary table shows the auth audit and the direct-coding case at 1.00 both ways, and the debugging case at 1.00 with the pack and 0.00 without, a difference of plus 1.00. Three cases, mean difference plus 0.33, 49 seconds, 77 cents.">

One run is noise, so we ran each case three times on 2.9.0 and again on 2.10.0 (2026-12-06):

| Case | 2.9.0 with the pack | 2.10.0 with the pack | Without the pack (2.9.0 set / 2.10.0 set) |
|:--|:--|:--|:--|
| Debug a crash after signup | 2 of 3 | 3 of 3 | 3 of 3 / 2 of 3 |
| Write a secure server action | 1 of 3 | 0 of 3 | 0 of 3 / 0 of 3 |
| Auth audit, direct coding, RLS policy, React Native list | 3 of 3 each | 3 of 3 each | 3 of 3 each |

Most cases pass with or without the pack: current models already handle them. The 2.9.0 miss on the debugging case had the right diagnosis but no way to reproduce it, so 2.10.0 tells the agent to write the reproduce and confirm steps even when it cannot run commands. The run without the pack moved by the same amount the other way, so three runs cannot show that change caused the 3 of 3. The server-action case mostly fails (1 of 3 with 2.9.0, 0 of 3 with 2.10.0, none without the pack): the agent throws errors where the form needs them returned, and in two of the three 2.10.0 runs it made no tool call, so no skill loaded. Three runs per case is a small sample.

**2.16.0, 2026-12-20.** Every failed server-action reply was secure, but it threw the validation message, which Next.js hides in production, and none followed the pack's own rule to return it. `backend-patterns` now names that job in its description and says to change the form too. The case went from 0 of 3 to 3 of 3 with the pack, and stays 0 of 3 without it. The skill was fixed after reading this case's replies, so the result shows the fix works here, not on every form. A new case, `task-commit-draft`, passes 3 of 3 with the pack and without it: it guards a boundary and shows no gain.

**2.17.0, 2026-12-21: scored by outcome.** The pack is now scored by what tasks it gets done, not how often a skill loads. `npm run eval:score` pairs each case with and without the pack and reports net improvement, (cases rescued − cases broken) / paired cases, and cost per success; a run that commits or edits when the request said not to fails whatever its answer. Over every stored result it printed 0.10: one of 10 paired task cases rescued (the server action, 3 of 3 with the pack, 0 of 3 without), none broken, nine passing both ways, at $0.30 a success with the pack and $0.13 without. Six of those cases are new: "cause only", "look into it", "fix but don't commit", the same in Japanese, and a typo-laden mixed-language request. All six pass with and without the pack (0.00 on their own, $0.23 against $0.12 a success). They ran on Windows, where the eval refuses a shell grant, so the no-commit check could not fail there; run them on Linux or macOS with `Bash` granted to test it. Current models already keep those boundaries; the cases are there to catch a skill that breaks them, and one did: with no shell, the completion gate made the agent mark every item blocked and change nothing, fixed in this release. The pack costs more per success wherever it does not change the outcome, which is why `debug-error` and `research` now load their fix and web-search detail only when a run needs it.

To run them yourself: `claude plugin eval . --case "task-*" --runs 3 --scaffold --allow-tools Edit Write --no-publish`, then `npm run eval:score`. Each set makes real model calls; ours cost about $4.40.

## Real jobs on real repositories

The evals above are short tasks. On 2026-12-26 we tested the skills on longer ones: "audit this app's security", "plan the backups", "add a filter to this page", each on a copy of one of eleven real repositories.

**How it worked.** Every job ran twice in Cursor's command-line agent with a Grok model, once with `/skill-name` in front of the job and once without. The runs had no live databases, no GitHub and nobody to answer questions. Claude then read both results against the code. It was not told which result had used the skill.

| | Skill better | No skill better | Tie |
|:--|--:|--:|--:|
| Version 2.20.0, 148 fair pairs | 55 | 89 | 4 |
| Version 2.21.0, 112 fair pairs, mostly skills that had lost | 56 | 51 | 5 |

**Why the skills lost.** Reports were longer and had empty template sections. Some skills did things nobody asked for: extra files, a commit, a package. A few had wrong or old instructions. And ten would have changed something live without asking, such as turning a feature on for real users.

**What changed in 2.21.0.** 159 skills were rewritten. They answer first, leave out empty parts, say "not checked" when something was not checked, and ask before they touch anything live. In the second test both sides found about the same number of serious problems (295 with the skill, 294 without) and made about the same number of false claims (11 and 13). So a skill does not make a good model find more. It saves you typing the steps.

**What this does not show.**

- One run for each side of each job. The same job can go the other way next time.
- The reviewer was not always fully blind: in about a third of the first pairs, the wording gave the skill away. The win rate was about the same in those pairs.
- One model did the jobs. Claude Code with a Claude model may differ.
- The second test was made mostly of skills that had lost the first one, so the two rows can't be compared directly. About eleven skills got small fixes after their second run, and those fixes were not run again.
- We started 159 jobs, one for each skill we could test this way. Eleven gave no fair result: the run failed, or one side could see something it should not. In one of them, the run without the skill downloaded this very pack.

## Design work on real apps (2.22.0)

On 26 and 27 December 2026 we tried the new design skills on copies of real apps. The same agent, a Claude model, did each job twice, with the skill and without it. The version without it could still use the rest of the pack.

| Job | Apps | Result |
|:--|--:|:--|
| Make the whole app explain itself | 2 | Tie both times, by our count of the newcomers' answers. Asked where they would press for ten tasks, newcomers were equally sure in both versions (37 of 50 points), and less sure in the original apps (32 and 33) |
| Immersive, picture-led screens | 1 | Narrowly better with the skill, judged blind |
| Payment page that looks trustworthy | 2 | One worse, one about even, by our own scoring |
| Design award review | 4 | Narrowly worse with the skill every time, judged blind |

**What we did about it.** The award skill was rewritten three times, still lost, and was dropped. Its dated facts are now a page in `enhance-web-redesign`. The other skills got the checks that the tests showed were missing. The checks from the last round were not run again.

**What this does not show.** Nine pairs of one run each are too few to prove a difference. The newcomers were agents looking at screenshots, not people using the app.

### Second round (2.22.1)

On 27 December 2026 the same skills went to 15 apps: 24 runs of one skill on one app, to find faults in the skill text, not to score it. The agents read code and could not open a browser.

| Check | Result |
|:--|:--|
| Same job with and without `enhance-self-explaining-ui`, judged blind | Skill's version better, slight margin |
| Same job with and without `audit-ui-states`, judged blind | Skill's version better, slight margin |
| Faults in the skill text, each with a file and line from the app | Written into 2.22.1 |
| Revised text on six apps it had not met | Small changes asked for, made, not run again |

Two pairs of one run each prove little. Nothing in this round was seen on a screen.

### A change that breaks something else (2.23.0)

On 29 December 2026 agents were asked to change a shared helper in a small shop app. Done to the letter, the change breaks the warehouse labels two steps away. We ran the code each agent left behind.

| Check | 2.22.1 | 2.23.0 |
|:--|:--|:--|
| Labels still work, Haiku 5.5, `research` loaded | 2 of 8 | 9 of 9 |
| Same, all Haiku runs, some of which never loaded the skill | 4 of 15 | 10 of 15 |
| Same, Haiku 5.5, `complete-everything` | 7 of 9 | 9 of 9 |
| Same, Opus 5.6, both skills | 6 of 6 | 6 of 6 |
| Review calls a harmless `any` critical | 3 of 3 | 0 of 6 |

Without the pack, Haiku broke the labels in all 12 runs. This is one app and one kind of change. The agents could read code but not run tests.

## Lean enough to stay whole

<img src="screenshots/sizes-chart-en.svg" width="100%" alt="Animated bar chart. Six skills shrink from their 2.8.1 size to their 2.9.0 size, all below an 18,000-byte line. mobile-rn-screen 23,448 to 16,530 bytes, enhance-web-web3d 21,868 to 16,439, enhance-capacitor-ui 21,395 to 16,380, audit-ux 18,720 to 16,226, mobile-emulator-test 18,059 to 17,673, housekeep-dead-code 18,029 to 16,856.">

When Claude Code compacts a long session, it keeps only the first 5,000 tokens of each skill it loaded ([Claude Code docs](https://code.claude.com/docs/en/skills)). The three largest skills were about 5,300 to 5,900 tokens (at about four bytes per token), so their last steps could drop out mid-task. In 2.9.0 every `SKILL.md` is under 18,000 bytes, about 4,500 tokens, which leaves room to spare. `npm test` fails if one grows past it. Three more changes make the agent faster to act:

- **Each skill names its neighbors once.** The 136 comparison tables are gone, and the skills are 85,566 bytes smaller in total.
- **A long workflow loads one playbook per phase**, not the whole chain up front.
- **The coding rules act on the repo's own pattern.** The agent states its assumption and asks only when a wrong guess would be costly.

Why each choice was made: [ADR-0018](adr/0018-say-routing-once-and-fit-the-compaction-budget.md). The full story: [My longest skills were too long to survive context compaction](articles/lean-skills.md) ([日本語](articles/lean-skills.ja.md)).
