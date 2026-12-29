# Documentation

**New here?** Read [Getting started](GETTING-STARTED.md). It takes you from nothing installed to a first job. No terminal? Use [Start without a terminal](START-WITHOUT-A-TERMINAL.md) instead.

You don't need the other pages to use the pack. Come back when you have one of these questions.

## Using the pack

| Your question | Page |
|:--|:--|
| What do I type for this job? | [Trigger cheat sheet](TRIGGER-CHEATSHEET.md): "say this, get that skill" |
| Which skills are there? | [Skills](SKILLS.md): every skill in one line. [Catalog](CATALOG.md): each skill in full, with commands and good combinations |
| How do I choose what to install, update it, or remove it? | [Install, update, uninstall](INSTALL.md), with troubleshooting |
| What else is in the pack? | [Reference](REFERENCE.md): commands, subagents, rules, tool connections (MCP) |
| How does the check that stops an agent from quitting early work? | [The completion gate](articles/completion-gate.md) |
| Does it really help? | [Proof](PROOF.md): the tests with and without the pack, the losses included |
| Which model should I use, and how hard should it think (its "effort")? | [Model and effort](MODEL-AND-EFFORT.md) |

## Going further

| Your question | Page |
|:--|:--|
| How do I run several plans one after another? | [Plan loops](PLAN-LOOPS.md): how to chain the 23 `plan-*` skills |
| What does a finished plan look like? | [Examples](examples/README.md) |
| How do I give my own project standing instructions? | [AGENTS.md template](AGENTS.template.md): mission, stack, roadmap and agent rules to copy into a repo |
| How do I write down what a feature promises its user? | [Experience contract](EXPERIENCE-CONTRACT.md): a template with a checker and two worked examples |
| What do codes such as E0 to E4 in a finding mean? | [Experience lenses](EXPERIENCE-LENSES.md): the codes for how a user flow breaks and how strong the evidence is (EBT v1, from Mushi Mushi, CC BY 4.0) |

## Working on the pack itself

| Your question | Page |
|:--|:--|
| How do I add or change a skill? | [Contributing](CONTRIBUTING.md), then the [prompt playbook](PROMPT-ENHANCEMENT-PLAYBOOK.md) for the wording |
| Why was it built this way? | [Decision records](adr/INDEX.md) |
| Which skills come from other people? | [Third-party skills](THIRD-PARTY-SKILLS.md). Read it before you edit a `thirdparty-*` folder |
| What did the reviews of 2.14.0 find, and what is still open? | [Review findings](PLAN-REVIEW-FINDINGS-2026-12.md) |
| How is a release made? | [Publishing](PUBLISHING.md) |
| Where is the pack listed, and how is it announced? | [Distribution](DISTRIBUTION.md), [Promotion](PROMOTION.md), [Launch kit](LAUNCH-KIT.md) |

The skill counts come from the folders in `skills/`. `npm run check:skills` checks the main ones, and `npm run fix:skills` corrects them. [Skills](SKILLS.md) shows a higher total because it also lists the Cursor-only skills. Pictures for the README are in [screenshots/](screenshots/).

## Old records

Kept for history. Don't follow them as instructions: [housekeeping report, June 2026](HOUSEKEEP-REPORT.md) and [skill pack plan, 94 skills](PLAN-SKILL-PACK-ENHANCEMENT.md).

## Outside this folder

[README](../README.md) · [Changelog](../CHANGELOG.md) · [Security: keys and tool connections](../SECURITY.md) · [llms.txt, for AI readers](../llms.txt)
