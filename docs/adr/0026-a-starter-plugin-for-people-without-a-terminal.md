# 0026. A starter plugin for people without a terminal

Status: Accepted            Date: 2026-12-26

## Context

The maintainer asked for a way in for people who don't code. Every install route needed a
terminal. Claude's chat app can add a plugin marketplace by clicking, but it refuses a whole
plugin that has a top-level `bin/` folder
([platform support](https://claude.com/docs/plugins/platform-support), read 2026-12-26), and
the `kenji` plugin is the repo root, which has one. Its skills also expect a repo, a
terminal and pull requests.

## Decision

1. **A second plugin, `kenji-starter`, in the same marketplace,** in `plugins/kenji-starter`:
   one short skill, `new-to-code`, for a plain chat. It has the pack's version and holds text only;
   `check-docs-facts` fails on anything else.
2. **Its skill is not in `skills/`.** It is not part of the 165, the installer, the
   profiles or the listing budget (ADR-0010).
3. **The website serves it as a ZIP,** built when the site is published, for "Upload plugin"
   and for other apps.
4. **It adds a check and prescribes nothing.** The model answers as it would anyway, then
   looks for named traps. Any change to it is compared blind with plain Claude, on requests
   that were not used to write it.
   Tested on 2026-12-26 with two blind reviewers and Claude Sonnet: 19 of 24 requests won,
   counting a pair as lost when the reviewers disagreed. The model loaded the skill in 20
   of the 24, and won 16 of those.

ADR-0005 stands: this is one repo, one version and one npm package.

## Rejected

- **Six skills that say how to explain, teach, plan and so on.** Tested first. Plain Claude
  Sonnet won 7 of 12, and 9 of 12 again after a rewrite: the recipes replaced good answers with worse ones.
- **An MCP server, local (`.mcpb`) or remote.** No source shows that Claude loads skills from
  one, prompts there are picked by hand, and a remote one has to be hosted.
- **The `core` profile as the starter.** It is for people with a repo.
- **Moving `bin/`.** It is the npm package's command, and the full pack would still not suit a chat.
