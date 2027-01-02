# 0030. Version 3 installs less, and only what helped

Status: Accepted            Date: 2027-01-02
Amends: ADR-0005 (what a default install holds) and ADR-0020. Supersedes ADR-0024, decision 2.

Proposed on 2027-01-01. The owner approved version 3 on 2027-01-02, with one change:
the installer asks about the rules and recommends yes.

## Context

- In blind pairs, 2.20.0 lost to the plain agent 55 to 89, and 2.21.0 was about even at
  56 to 51, mostly on skills that had lost.
- A run with the pack costs about two to four times as much (`evals/README.md`).
- A short list of checks added to the agent's own answer won 19 of 24 (ADR-0026).
- On the maintainer's computer, two skills were 189 of 211 pack skill calls (ADR-0024).
- The default install wrote six rule files. In Claude Code four of them loaded in every
  session of every project, about 9,000 bytes.

## Decision

1. **The installer asks about two parts**: the rules, and the stop check with alerts and
   status line. It recommends yes. With nobody there to answer, it adds neither. An
   update keeps what is there. Each part can be added or taken out alone.
2. **Claude Code stops getting the ports of Cursor's built-in skills** unless asked
   (`--with-cursor-skills`).
3. **A skill stays only if it earns its place.** Each one is compared blind with the plain
   agent. One that wins nothing and loses at least once is rewritten as checks and tested
   once more, on jobs by an author who has not read it. If that happens again it leaves
   the pack. An update moves the user's copy to `~/.kenji/kept/`, edits included.
4. **Six skills left under that rule:** `audit-security`, `complete-everything`,
   `debug-error`, `docs-adr`, `workflow-housekeep`, `workflow-release-prep`. Their
   commands went with them. How often the maintainer types a skill is no reason to keep
   it for everyone: `complete-everything` was one of the two most used.
5. **The stop check stays** and works with `burndown-full`.
6. **Results are published per skill with their cost** (`docs/PROOF.md`), and skills
   without a result are called untested.

## What the proposal asked for, and what was met

| Asked for | Met? |
|:--|:--|
| Every remaining skill has a blind result on a current Claude model, with its cost | **No.** 19 of the 26 core skills do. The other seven, and about 135 in the optional sets, are untested, and the docs say so |
| A test shows how often an agent stops early with and without the stop check | **No.** Not measured; the docs say so |
| Install tests on Linux, Windows and macOS | In CI, before the merge |
| One real session in Codex CLI and one in Gemini CLI | **Partly.** Both programs listed the installed skills and rules. No model session ran: neither was signed in |
| Three people outside the project install it | **No.** Three AI agents played newcomers. They are not users |

The owner was told which were not met before the merge.

## Alternatives

- **Call the next release 3.0.0 as it is.** Nothing breaks, so the number would say
  something untrue.
- **Split the package.** ADR-0005 rejected it, and profiles already do the job.
- **Add the rules without asking.** All three newcomer agents advised against the rules.
  The owner decided: ask, and recommend yes.
- **Keep the six skills as they are often used.** They cost more and did no better. A
  plain request does the job.
- **Rewrite them a third time.** With two pairs a round, any skill wins in the end by luck.

## Consequences

Names disappear and a new install does less, which makes it a major version. Two to
four pairs per skill filter out skills that never win; they do not prove that a kept
skill helps. A new skill needs more pairs won than lost before it joins. The first one to try, for
articles, lost eight of eight and did not.
