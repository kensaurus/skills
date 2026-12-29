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
| Does it really help? | [Proof](PROOF.md): the tests with and without the pack, the losses included |
| Which model and effort should I use? | [Model and effort](MODEL-AND-EFFORT.md) |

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
| How is a release made? | [Publishing](PUBLISHING.md) |
| Where is the pack listed, and how is it announced? | [Distribution](DISTRIBUTION.md), [Promotion](PROMOTION.md), [Launch kit](LAUNCH-KIT.md) |

The skill counts in these pages come from the folders in `skills/`. `npm run check:skills` fails when a number is wrong, and `npm run fix:skills` corrects it. Pictures for the README are in [screenshots/](screenshots/).

## Old records

Kept for history. Don't follow them as instructions: [housekeeping report, June 2026](HOUSEKEEP-REPORT.md), [skill pack plan, 94 skills](PLAN-SKILL-PACK-ENHANCEMENT.md), [plan review, December 2026](PLAN-REVIEW-FINDINGS-2026-12.md).

## Outside this folder

[README](../README.md) · [Changelog](../CHANGELOG.md) · [Security: keys and tool connections](../SECURITY.md) · [llms.txt, for AI readers](../llms.txt)
