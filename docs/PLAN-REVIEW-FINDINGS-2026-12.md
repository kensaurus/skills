# Review findings on 2.14.0: what was done, what is open

Two outside reviews of 2.14.0 were checked against the source and the official
docs on 2026-12-20. The reasons for the changes are in
[ADR-0019](adr/0019-declared-dependencies-and-user-only-skills.md).

## Done in this change

| Finding | Evidence | Change |
|:--|:--|:--|
| Profiles missed skills their workflows need | 6 missing chain steps: web 3, growth 2, mobile 1 | `profiles.json`, rule in `validate-skills` |
| Commands installed without their skill | `--claude --profile core` installed 34 commands; 15 have their main skill in `core` (the review counted 17 of 38 in its own simulation) | `bin/install.mjs`, `metadata.router` |
| `workflow-gtm` loads a user-only skill | `metadata.chain` and Step 7 | Step 7 tells the user what to type |
| `kenji` under "Other skills" on skills.sh | `skills.sh.json` had no group for it | "Start here" group, rule in `validate-skills` |
| "Write a commit message" also commits | `workflow-git-commit` | Draft and commit are separate |
| Progress survives a compaction in one sentence | 7 chained workflows | `.cursor/<workflow>-state.md` |
| The router loads a 22 KB index | 21,994 bytes | Five files of 2,920 to 6,316 bytes |
| "Each skill asks first, tests first" is not true of every skill | 9 files | Reworded |
| `--auto` then `--verify --all` | `--verify --all` fails when one tool is installed (`test-install`) | `--verify --auto` |
| The server-action eval passed 0 of 3 | The replies threw errors the user never sees and did not follow the pack's own rule | `backend-patterns` description and one rule: 3 of 3 on 2026-12-20 |
| Web profile says 45, installs 74 | `profiles.json` | README and `--list-profiles` show both numbers |

The owner also approved `core` for first installs
([ADR-0020](adr/0020-first-install-gets-core.md)).

Found while checking, in neither review: a mistyped installer option ran a real
install, and Codex CLI did not know which skills are user-only.

## Open: the owner decides

| Item | Why it waits |
|:--|:--|
| `debug-error` and `workflow-onboard` do not load from a plain request | The route cases ran in an empty folder, which explained `build-feature`, `research` and `release-prep`: in a repo they load. These two do not, and new descriptions did not help. See [Known misses](../evals/README.md#known-misses). On one debugging case the answer was as good without the skill, for a third of the cost; onboarding is not compared yet. Next: make `debug-error` cheaper |
| Names-only routing test for Codex CLI 0.176 | Measured offline on 2026-12-21: names alone rank the right skill first in 6 of 16 route cases, trigger phrases in 10 (`npm run eval:routing`). The installer now tells Codex users how to turn descriptions back on. A live Codex run is still open: Codex CLI is not installed on this computer |
| Near-miss routing cases, and descriptions | ADR-0016 wants evals before description changes; each run costs money |
| README headline "Your AI agent said done. Was it?" | Positioning. The stop check works only in Claude Code and Cursor, so the claim needs that limit beside it |
| Collapse "More from KENSAURUS" | 10,266 of the README's 27,631 bytes before this change |
| `doctor`, `demo`, `explain` | New features. `--verify` (now also hook registration), `--dry-run` and `--list-profiles` cover part of `doctor`. `--recommend` shipped in 2.17.0 |
| Usage tracking | Today the installer opens no network connection. Tracking changes that promise |
| Search pages and Japanese pages | Content work, after the README decision |

## Not changed, with the reason

- Shorter skill bodies: every `SKILL.md` already fits the budget (ADR-0018).
- Absolute README links for npm: 16 link targets are not in the archive. Whether
  npm resolves them to GitHub was not confirmed: npmjs.com answered 403.
- The images that still say "ask first, test first" come from
  `docs/screenshots/src/showcase.html` and need a new render.

## Sources, read 2026-12-20

- https://learn.chatgpt.com/docs/build-skills: descriptions left out since
  0.176.0, `policy.allow_implicit_invocation`
- https://code.claude.com/docs/en/skills: commands merged into skills, what
  returns after a compaction
- https://geminicli.com/docs/cli/skills/: name and description loaded at start
- https://www.skills.sh/docs/customize: groups, first group wins
- https://agentskills.io/skill-creation/optimizing-descriptions: near-miss
  queries, three runs each
- https://code.claude.com/docs/en/plugin-evals: grader types
