# 0023. Cursor's copy of the pack lives in ~/.agents/skills only

Status: Accepted            Date: 2026-12-21
Supersedes: the Cursor mirror described in ADR-0001 (two Cursor skill folders)

## Context

Since 2.0 the installer wrote Cursor's skills to `~/.cursor/skills/` and then
mirrored that whole folder, the user's own skills included, into
`~/.agents/skills/`, which Codex and Gemini also read.

On 2026-12-21:

- Cursor is now Grok Build. Its Agents Window reads user skills from
  `~/.agents/skills/` and `~/.cursor/skills/`, and "for compatibility" from
  `~/.claude/skills/` and `~/.codex/skills/`. Its Terminal UI reads
  `~/.agents/skills/` and `~/.grok/skills/`; "`~/.agents/skills/` is the only
  directory both surfaces read" (docs.grok.com/build/agents-window/skills).
- The installed Cursor 3.35.4 on the owner's PC already reads the same set of
  folders (its workbench bundle lists `.cursor/skills`, `.agents/skills`,
  `.claude/skills`, `.codex/skills`, `.grok/skills`).
- Grok Build's "Sync Skills for Cloud Agents" moves the contents of
  `~/.cursor/skills/` into cloud storage; only that folder syncs.
- The docs do not say how two skills with one name are shown.

So an `--all` install put each skill in front of the Agents Window up to three
times, and turning sync on moved the pack away, after which `--verify`
reported it missing.

## Decision

1. **Cursor's skills go to `~/.agents/skills/` only**, the same single copy
   Codex and Gemini use. Only this pack's skill folders are written; the
   user's own `~/.cursor/skills/` is no longer copied anywhere.
2. **An install moves the pack's folders out of `~/.cursor/skills/`**, copying
   each to `~/.cursor/.kenji-pruned/<stamp>/cursor-skills-moved/` first; a link
   left by `--link` is unlinked and its target is not touched. Folders the pack
   does not ship stay. `--verify` warns while old copies remain. `--clean`
   leaves `~/.cursor/skills/` alone and wipes only the pack's folders in
   `~/.agents/skills/`, backed up.
3. **Copies the old mirror made of the user's own skills are removed only
   when nothing can be lost**: the install ledger records that the installer
   made the copy, the original in `~/.cursor/skills/` is identical, and neither
   Codex nor Gemini is set up (they read only `~/.agents/skills/`, so there the
   copy is the only one). Folders are compared by identity (volume and file id), not by how a path is
   spelled: when the two are one (one linked to the other), nothing is moved or
   removed. A removed mirror copy is still kept aside first.
4. **`--no-agents-mirror` keeps the old layout** (skills in
   `~/.cursor/skills/`, nothing in `~/.agents/skills/`) for a user who wants
   the pack synced to Cloud Agents.
5. **First-install detection counts `~/.agents/skills/`** for Cursor, so a
   full install is not narrowed to core after the move.
6. **Skills never hard-code a home path to their own folder.** Scripts are run
   from `<skill-dir>`, the folder the SKILL.md was loaded from.

## Rejected alternatives

- **Keep `~/.cursor/skills/` and drop the mirror:** the Terminal UI would lose
  the pack, and cloud sync would still move it away.
- **Keep both:** two copies in front of the same window, with no documented
  de-duplication.
- **Skip the Cursor copy when Claude Code is installed** and rely on Grok
  Build's compatibility import of `~/.claude/skills/`: that import can be
  turned off (Third-Party Imports), and older Cursor builds would get nothing.
- **`engines["claude-code"]` in plugin.json** (raised in the same review): it
  refuses the plugin below a Claude Code version, and only the evals need a
  minimum version (2.1.299), not the plugin.

## Consequences

With Claude Code installed too, Grok Build can still see a skill twice, once
from `~/.agents/skills/` and once through its `~/.claude/skills/` import.
INSTALL.md says how to turn that import off. Cloud Agents do not get the pack
unless the user picks the old layout. Uninstall and `--verify` follow the new
folder; installs from before 2.18.0 are moved on their next install.
