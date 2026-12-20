# 0019. Installed sets are complete, and user-only skills stay user-only on every host

Status: Accepted            Date: 2026-12-20

## Context

Two outside reviews of 2.14.0 were checked against the source on 2026-12-20:

- Only `core` was checked against `metadata.chain`. Six chain steps were
  missing from `web`, `mobile` and `growth`.
- A command stayed in a profile when it named any installed skill, so
  `/perf-plan` was installed with `core` without `plan-perf-audit`.
- `workflow-gtm` chained to `iterate-gtm-weekly`, which the model cannot load.
- Codex CLI does not read `disable-model-invocation`. Its own switch is
  `policy.allow_implicit_invocation` in `agents/openai.yaml`, and it defaults
  to true (learn.chatgpt.com/docs/build-skills, read 2026-12-20). The six
  user-only skills, `deploy-npm` among them, had no such file.
- The installer skipped options it did not know. `--claude --dryrun` wrote 420
  files.
- Chained workflows carried their state through a compaction in one sentence
  (ADR-0018, decision 5).

## Decision

1. **Each profile plus `core` is closed under `metadata.chain`.**
2. **A command belongs to its main skill**, the first one in bold. A command
   that picks between skills says `metadata.router: "true"` and stays when any
   of them is installed.
3. **A user-only skill is never in a chain**, and ships `agents/openai.yaml`
   with `allow_implicit_invocation: false`. A workflow tells the user what to
   type instead.
4. **Unknown options and stray words are errors.** Nothing is written.
5. **Chained workflows keep a state file** from the second phase on:
   `.cursor/<workflow>-state.md`, six headings. This extends ADR-0018 decision 5.
   The stop check does not read these files; it reads only the
   `complete-everything` and `burndown` ones.
   `handoff` uses the same content but stays user-only.
6. **The router index is split by kind of job**, five files in place of one.

`validate-skills`, `check-docs-facts`, `generate-skill-index --check` and
`test-install` enforce 1 to 4 and 6. Nothing enforces 5, and no eval covers it yet.

## Consequences

- `web` grows by 3 skills, `growth` by 2 and `mobile` by 1.
- `--claude --profile core` installs 15 commands, not 34; each one can run.
- Gemini CLI has no documented user-only switch. There, its own prompt before a
  skill starts is the only guard.
- A script that passed an option the installer ignored now fails.
- Mushi pipelines built from the `workflow-gtm` chain lose the weekly step.

## Rejected

- **Let workflows call `handoff`.** It is user-only, and a file outside the repo
  is hard for the next session to find.
