# 0030. Version 3 installs less, and only what helped

Status: Proposed            Date: 2027-01-01
Would amend: ADR-0005 (what a default install holds) and ADR-0020

The owner has not approved this. Nothing in 2.24.0 depends on it.

## Context

- In blind pairs, 2.20.0 lost to the plain agent 55 to 89, and 2.21.0 was about even at
  56 to 51, mostly on skills that had lost. The whole pack has not been tested since.
- A run with the pack costs about two to four times as much (`evals/README.md`).
- A short list of checks added to the agent's own answer won 19 of 24 (ADR-0026).
- On the maintainer's computer, two skills were 189 of 211 pack skill calls (ADR-0024).
- The default install writes six rule files. In Claude Code five of them load in every
  session of every project, about 14,000 bytes.

## Proposal

1. **Rules become a choice.** The default install writes skills, commands and subagents.
   `--with-rules` adds the rules. An update asks nothing and removes nothing: rules
   already installed stay and are updated.
2. **Claude Code stops getting the 12 ports of Cursor's built-in skills** unless asked.
   Some, such as `update-cursor-settings`, do nothing for a Claude Code user.
3. **A skill stays only if it earns its place.** Each one is compared blind with the plain
   agent. One that loses is rewritten as checks and tested once more; if it loses again it
   leaves the pack. The installer moves a removed skill to `~/.kenji/kept/`.
4. **It ships when** all of the following hold:
   - every remaining skill has a blind result on a current Claude model, with its cost;
   - a test shows how often an agent stops early with and without the completion gate;
   - the install tests pass on Linux, Windows and macOS, and one real session has run in
     Codex CLI and one in Gemini CLI;
   - three people outside the project have installed it and said what confused them.

These break what people have today: names disappear and a new install does less. That is
what makes it a major version.

## Alternatives

- **Call the next release 3.0.0 as it is.** Nothing breaks, so the number would say
  something untrue.
- **Split the package.** ADR-0005 rejected it, and profiles already do the job.

## Open questions for the owner

- The blind tests use the owner's plan. How much may they use?
- Should the two skills that are used most stay even if a test calls them even?
