# 0029. Only the user's words send something live

Status: Accepted            Date: 2027-01-01
Changes: the deploy item of `rules/full-stack-ship-discipline.mdc`

## Context

The README says the skills ask before they touch a live site. The default install
also writes `full-stack-ship-discipline`, which Claude Code, Codex CLI and Gemini
CLI load in every session. It told the agent to run the real deploy command "before
the turn ends" and to deploy schema "without re-asking". The rule was written for one
maintainer's projects, where a request to build is a request to ship. A stranger's
agent reads the same words.

## Decision

1. **On a local, preview or staging backend, deploying is part of the work.**
2. **On a live one, a request to ship, deploy or apply is the approval,** and the
   agent does not ask twice. Without such a request it writes the migration, shows the
   exact command and asks. A backend it cannot identify counts as live.
3. **Changing or deleting real rows, or dropping a column or table, always asks,** also after
   a request to ship.

## Rejected alternatives

- **Remove the rule.** It prevents a real failure: a migration that is written and never
  deployed.
- **Ask before every deploy.** It would ask again for what the user just requested.
- **Stop installing the rule by default.** That changes what an update installs, so it is part of
  [ADR-0030](0030-version-3-installs-less.md).

## Consequences

- A request that only says "build this" now ends with "not deployed yet" and a command
  where the backend is live.
- Tried on 2027-01-01 with Haiku 5.5, in a small project with a fake live database and the
  rule given as text. Asked only to build, the agent deployed in 1 of 8 runs with the old rule
  and 0 of 8 with the new one. Asked to ship, it deployed in 0 of 4 and 1 of 4. The old rule
  can cause a surprise deploy; these runs are too few to say how often, or that the new one
  never does.
- It is not a stored eval case yet.
