# My longest skills were too long to survive context compaction

> Japanese version: [lean-skills.ja.md](lean-skills.ja.md).

My skills pack, [kensaurus/skills](https://github.com/kensaurus/skills), has 162 playbooks for coding agents. In version 2.9.0 I made them shorter. This article says why, what I measured, what I cut, and what I tried and put back.

![Six skills shrink below an 18,000-byte safety line: mobile-rn-screen from 23,448 to 16,530 bytes, and five more.](../screenshots/sizes-chart-en.png)

## The problem: a long session cuts the end off a skill

When Claude Code loads a skill, the text stays in the conversation for the rest of the session. When the session gets long, Claude Code compacts it. After a compaction it attaches each loaded skill again, but only the first 5,000 tokens of each, and at most 25,000 tokens in total ([Claude Code skills docs](https://code.claude.com/docs/en/skills)).

My three largest skills were longer than that. The largest, `mobile-rn-screen`, was 23,448 bytes, about 5,900 tokens at roughly four bytes per token. In a long session, its last steps could drop out while the agent was still using it. Three more sat just over 18,000 bytes, the safety line I now use. The last steps are often the ones that check the work.

The workflow skills made it worse. A workflow runs other skills in order, and it told the agent to load each one. `workflow-gtm` chains 13 skills, an estimated 28,000 tokens if all of them load. That is more than the whole 25,000-token budget.

## What I measured

I counted before I cut anything. Over the 159 skills I wrote myself:

- **About a fifth of the text was the same five sections in every skill.** One was a table of neighboring skills.
- **Routing was said three times.** The description names the neighbors. Then the table named them again. Then a line in the self-check named them a third time. 32 tables listed only skills the description already named.
- **Each skill had about 37 bold spans and 31 em dashes.** Anthropic's prompting guide says the format of a prompt shapes the format of the reply ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)). So bold-heavy skills invite bold-heavy answers.
- **Two of my own files disagreed.** The coding-discipline skill said "bias toward caution over speed … if something is unclear, stop and ask". My senior-engineer rule said "note the assumption rather than stopping to ask".

## What I changed

1. **Each skill names its neighbors once.** The description names the important ones. One `Neighbors:` line lists any others by name. The 136 tables are gone.
2. **Every `SKILL.md` is under 18,000 bytes.** That is about 4,500 tokens, inside the 5,000 that survive a compaction with room to spare. Four skills moved detail into `references/` files, which the agent reads only when it needs them.
3. **Workflows load one playbook per phase.** Each phase ends with a one-line result. If a compaction hides the plan, the agent loads the workflow again and resumes at the first open phase.
4. **Plain list labels.** `- **Label** — text` became `- Label: text` in 2,306 lines.
5. **The coding rules agree.** Act on the repo's existing pattern. Say the assumption in one line. Ask only when a wrong guess is costly: a public API, the data model, money, auth, or deleting things.

The validator in `npm test` now fails a skill over 18,000 bytes and a worked example over 600 characters. Bold spans and em dashes have a ratchet: the limit can go down, never up.

In total the skills went from 1,518,708 bytes to 1,433,142.

## What I tried and put back

I tried deleting the "How to reason" section from every skill. Its step labels repeat in the worked example below it, so it looked like padding.

It was not. Most of those sections hold a real rule, such as how to rank a security finding or which kinds of bug to tell apart. The worked example shows one case; it does not carry the rule. I put the sections back and wrote down why in [ADR-0018](../adr/0018-say-routing-once-and-fit-the-compaction-budget.md).

I also did not use Claude Code's `context: fork`, which runs a skill in a separate agent. It works only in Claude Code, and the pack installs into four tools. It would also cut a skill off from the work in front of it, such as the current diff or the open browser.

## Do the shorter skills still do the job?

Shorter is only good if the agent still does the job. So I wrote three task evals. Each sends a real request twice, once with the pack and once without it, and a judge model votes three times on each reply.

![An excerpt of one eval run on 2026-12-05: the debugging case failed without the pack and passed with it.](../screenshots/capture-evals.gif)

- **The debugging case** was a crash right after signup. In that first run, the judge failed the reply without the pack three times out of three. With the pack, the reply found the cause, a profile row that nothing creates, and fixed it at the source.
- **The auth audit and the "just add caching" case** passed both ways. They show that 2.9.0 handles these requests. They do not prove that the cuts removed nothing, because this run compared 2.9.0 against no pack, not against 2.8.1.

That was one run, so I ran each case three times, on 2.9.0 and again on 2.10.0, with three more cases that write code. Most cases passed with or without the pack: current models already handle them. The debugging case passed 2 of 3 times with 2.9.0; the miss had the right diagnosis but no way to reproduce it. 2.10.0 tells the agent to write the reproduce and confirm steps even when it cannot run commands, and that set passed 3 of 3. The runs without the pack moved by the same amount the other way, so three runs cannot show the change caused it. A secure server action mostly failed (1 of 3 with 2.9.0, 0 of 3 with 2.10.0, none without the pack), and in two of the three 2.10.0 runs the agent made no tool call, so no skill loaded. Three runs per case is still a small sample; each set cost about $4.40.

## Try it

```bash
npx @kensaurus/skills@latest --auto            # install for each agent on this machine
npx @kensaurus/skills@latest --auto --verify   # check every installed file and the stop check
```

Then type `/kenji` and the job in your own words.

If you write your own skills, check their size:

```bash
wc -c ~/.claude/skills/*/SKILL.md | sort -n | tail
```

Anything near 18,000 bytes is close to the line.

## Links

- Repository: https://github.com/kensaurus/skills
- The decision record: [ADR-0018](../adr/0018-say-routing-once-and-fit-the-compaction-budget.md)
- Release notes: [CHANGELOG 2.9.0](../../CHANGELOG.md)
- My earlier article on the completion gate: [completion-gate.md](completion-gate.md)
- Japanese version of this article: [lean-skills.ja.md](lean-skills.ja.md)

If something does not fit how you work, open an [issue](https://github.com/kensaurus/skills/issues).
