# 0021. Verify checks that the hooks are registered, not only that the files match

Status: Accepted            Date: 2026-12-21

## Context

`--verify` hash-checked every packaged file, including the hook scripts in
`kenji-hooks/`, but never opened `~/.cursor/hooks.json` or
`~/.claude/settings.json`. A user report on 2026-12-21 showed it passing with
both files deleted or replaced by `{}`. In a sandbox the same day, 2.16.0's
`--verify` exited 0 in both states and exited 1 only when a script changed. The
completion gate was off while the tool said everything matched.

The install had the same gap. With a `settings.json` that was not valid JSON it
printed a warning, skipped the merge, and still ended in "post-install verify"
success.

A script on disk does nothing until the host's config runs it. Claude Code says
a settings file with invalid JSON "did not load, so nothing in them is in
effect, including hooks" (code.claude.com/docs/en/settings, read 2026-12-21).

## Decision

1. **`--verify` and the post-install check read the hook config the way the
   host does.** Cursor: `hooks.json` exists, is a JSON object with
   `version: 1`, and `hooks.stop` holds exactly
   `node kenji-hooks/completion-gate.mjs --host=cursor`. Claude Code:
   `settings.json` is a JSON object whose `hooks.Stop` holds the exact
   command the installer writes. A missing `hooks.Notification` entry for
   the desktop alert only warns: `docs/INSTALL.md` tells users how to
   remove it.
2. **Match the command exactly, not with `MANAGED_GATE`.** That pattern also
   matches the pre-2.0.0 `cursor-kenji-hooks` folder, whose script the
   installer deletes, so an old entry would pass while pointing at nothing.
3. **The copy in Claude's `settings.json` does not count for Cursor.** Inside
   Cursor it runs only when the native entry is absent, and then with no
   `loop_limit` (ADR-0012).
4. **An install that cannot register the gate exits 1** and names the file.
   It does not rewrite a file it could not parse, and it saves the install
   ledger first, so `--uninstall` can still remove what it wrote.
5. **Registered but switched off is a warning.** `disableAllHooks: true` in
   the user settings, or `disableAllHooks`, `allowManagedHooksOnly` or
   `strictPluginOnlyCustomization` in a managed policy file, stops the gate
   from running. A project's settings can turn a user-level
   `disableAllHooks` back on, so `--verify` cannot know the result for every
   repo; it names the file and passes.

## Rejected alternatives

- **Pattern match on any `completion-gate.mjs` entry:** passes a stale
  legacy entry (decision 2).
- **Fail on `disableAllHooks`:** a project can override it, so the failure
  would be wrong in that project, and the user chose it on purpose.
- **Keep the install's warning and exit 0:** the warning scrolls past and the
  run ends in a success line, which is the false assurance the report found.
- **Ask Claude Code which hooks are active:** `/hooks` and `claude doctor` are
  for a person in a session; there is no command an installer can call.

## Consequences

A user with a hand-broken config sees `--verify` fail where it passed before,
with the file and the fix in the message. The check reads Cursor's user-level
`hooks.json` only; a project or team hook that registers the gate elsewhere is
not counted. Whether Cursor accepts a byte-order mark is not documented, so a
BOM fails the check.
