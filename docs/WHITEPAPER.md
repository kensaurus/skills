# What we learned from testing our own skills

A report on `@kensaurus/skills`, version 3. January 2027.

## The short version

- We gave Claude Code the same small jobs with and without each of our 25 everyday skills. Plain Claude Code won 33 of 49 comparisons, and cost less than half as much.
- We rewrote the 14 weakest skills as short lists of checks and tested them on new jobs. They won 11, lost 13 and tied 4. Six lost again, and we removed them. One of the six was among the two we use most ourselves.
- A skill helps when it holds something the agent would otherwise miss. It hurts when it adds work nobody asked for.
- We have not tested this pack against any other skill pack. We can't say it is better than one.

If you choose between skill packs, ask each of them for the same three things: results against the plain agent, the cost of each run, and a list of what was removed because it did not help.

## What a skill is

A skill is a text file with instructions for an AI coding agent. The agent reads it when a job matches, or when you type its name. It costs something every time: the agent reads the text, and then does what the text says.

So a skill has to beat a strong rival: the same agent, with no instructions at all.

## How we tested

1. **Same job, two runs.** Each run got a fresh copy of the same small app. One side had our core set installed and the skill named. The other side had neither. Both used Claude Sonnet.
2. **Code decides first.** In 42 of the 77 comparisons, hidden checks ran on what each side left behind. More checks passed means a win.
3. **Then a blind judge.** When both sides passed the same number, or the job had no checks, a second model read both results with the skill names taken out. It judged twice, with the order swapped. If it changed its mind, we counted a tie.
4. **The rule came first.** Before any run we wrote down: a skill that wins nothing and loses at least once is rewritten and tested once more. If it happens again, it goes.

## What we found

| | Won | Lost | Tied | Cost with skills | Cost without |
|:--|--:|--:|--:|--:|--:|
| Round 1: 25 skills, 49 comparisons | 12 | 33 | 4 | $12.28 | $5.40 |
| Second test: 14 rewritten skills, 28 comparisons, new app and jobs | 11 | 13 | 4 | $9.27 | $5.94 |

**The plain agent is already good at ordinary jobs.** On the hidden checks the two sides were usually equal. The judge then preferred the shorter answer that did only what was asked.

**Most losses came from extra work.** A decision record with made-up conditions for reviewing it. A long report where a short answer was asked for. A checklist file left in the project.

**The most thorough skill was not the best one.** `complete-everything` passed 16 of 16 checks. So did plain Claude Code, in about half the time and for about half the money.

**A new skill failed too.** We wrote one for articles, by our own new rules: short, and only checks. It lost all eight comparisons. Following our rules does not make a skill good. Only a test can tell.

**What to keep.** Skills that won both comparisons in their last test: `audit-performance`, `test-unit`, `workflow-build-feature`, `workflow-git-commit` and `workflow-quality-gate`. Two wins are a good sign, not proof.

The result for every skill is in [PROOF.md](PROOF.md).

## Three mistakes we made while testing

1. **We wrote the exam and the answers.** In our second round the same author had written the skills and the jobs. At least ten skills named the very faults we had planted. We threw the round away without reading it, and had a separate agent write new jobs.
2. **Our judge could see damaged text.** The step that hid skill names also cut ordinary words out of some answers. We fixed it and judged all 49 comparisons again.
3. **We tested late.** Most of these skills had been public for months. Test before you publish.

## What others found

- **SWE-Skills-Bench** tested 98 public skills on software jobs. For 92 of them it found no statistically significant effect. The few that helped gave the agent steps it would otherwise leave out. ([arXiv 2603.15401](https://arxiv.org/abs/2603.15401), version 2)
- **SkillsBench** picked skills for 87 tasks. The share of tasks solved rose from 33.9% to 50.5%. Focused skills, with at most three parts, did better than big ones. ([arXiv 2602.12670](https://arxiv.org/abs/2602.12670), version 4)

The two don't contradict each other. A skill chosen for a hard task can help a lot. A skill written for a job the agent already knows mostly costs money.

## What it costs, and what you can measure

- **Your own use:** type `/usage` in Claude Code. On a subscription it shows the share of your recent use that came from each skill, subagent and plugin. It is an estimate from your own computer.
- **Savings:** a share is not a saving. To know what a skill saves, you have to run the same job without it. `claude plugin eval` does that for a test case, and `npm run eval:score` prints the cost of each success on both sides.
- **No live counter.** We will not show "you saved X tokens". That number would be made up.

## What changed in version 3

- Six skills are gone. An update moves your copies to `~/.kenji/kept`.
- Fourteen skills were rewritten as short checks; eight of them passed our rule and stayed.
- The installer asks before it adds rules or helper scripts.
- Results are published for each skill, with the cost. Skills without a result are called untested.

## What a good skill looks like

This is our working rule now. It is based on a small number of tests.

1. Write checks, not steps. "Answer as you normally would, then check these five things."
2. Put in only what the agent misses. Run the job without the skill first and see what is missing.
3. Say what not to do: no extra files, no longer report.
4. Keep it short.
5. Let somebody else write the test. Decide before the test what would make you delete the skill.

## Limits

- Two comparisons per skill and round is very few. Luck can decide a single one.
- The jobs were small, on two small apps, with one model. Long jobs may turn out differently.
- The two rounds used different apps and jobs, and the second held only skills that had lost. So they can't show that the rewrites made the skills better.
- The setup blocked some commands. That hit the side with the skill more often: 130 times against 65 in the first round, 72 against 45 in the second. That may have cost it some comparisons.
- The judge is a language model. People might choose differently.
- The author of the second test had seen the names and one-line descriptions of the skills, not their text.
- About 135 skills outside the everyday set have not been tested this way.
- We wrote these skills and we ran these tests. Run your own.
