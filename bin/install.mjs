#!/usr/bin/env node
/**
 * kenji installer
 *
 * Usage:
 *   npx @kensaurus/skills@latest                  Merge-install into ~/.cursor/ AND ~/.agents/skills/
 *   npx @kensaurus/skills@latest --auto           Detect installed tools and install to each
 *   npx @kensaurus/skills@latest --claude         Install for Claude Code (~/.claude/) instead
 *   npx @kensaurus/skills@latest --codex          Install for Codex CLI (~/.agents/skills + ~/.codex/AGENTS.md)
 *   npx @kensaurus/skills@latest --gemini         Install for Gemini CLI (~/.agents/skills + ~/.gemini/GEMINI.md + commands)
 *   npx @kensaurus/skills@latest --antigravity    Install skills for Antigravity CLI (~/.gemini/config/skills)
 *   npx @kensaurus/skills@latest --all            Install for all four supported tools
 *   npx @kensaurus/skills@latest --clean          Mirror: make target paths match this repo exactly
 *   npx @kensaurus/skills@latest --only skills     Install only some groups (csv)
 *   npx @kensaurus/skills@latest --skill audit-ux  Install a single skill
 *   npx @kensaurus/skills@latest --profile core    Install only some profiles' skills (csv; core always included)
 *   npx @kensaurus/skills@latest --profile core --prune  Also remove pack skills outside the profile
 *   npx @kensaurus/skills@latest --list-profiles   Show the profiles and exit
 *   npx @kensaurus/skills@latest --recommend "<job>; <job>"  Smallest profile set for your jobs (no writes)
 *   npx @kensaurus/skills@latest --codex --codex-prompts  Also write ~/.codex/prompts (Codex before 0.117.0)
 *   npx @kensaurus/skills@latest --link           Dev mode: symlink instead of copy
 *   npx @kensaurus/skills@latest --restore [stamp] Restore a previous --clean backup
 *   npx @kensaurus/skills@latest --dry-run        Preview without changing anything
 *   npx @kensaurus/skills@latest --verify         Check files and hook registration against this package (no writes)
 *   npx @kensaurus/skills@latest --uninstall      Remove what the installer wrote (shows the plan first)
 *   npx @kensaurus/skills@latest --help
 *
 * Where Cursor (Grok Build) gets its skills (ADR-0023):
 *   ~/.agents/skills/   — the pack's skills, one copy. Both Grok Build surfaces
 *                         (Agents Window, Terminal UI) read it, and so do Codex
 *                         and Gemini. Cursor 3.35 reads it too.
 *   ~/.cursor/skills/   — left to the user. Older releases put the pack here as
 *                         well; an install moves those copies out (backed up),
 *                         because both folders are read and cloud sync moves
 *                         this one away. --no-agents-mirror keeps the old layout.
 *   skills-cursor names that Cursor already ships as managed builtins are not
 *   copied into ~/.cursor/skills (Claude still gets the portable copies).
 *   RENAMED_SKILLS prunes old skill directories after a rename so existing
 *   installs do not keep two near-identical copies. Honors --dry-run; skipped
 *   when --skill is scoped. RENAMED_RULES does the same for renamed rule files.
 *
 * Claude Code paths:
 *   ~/.claude/skills/    — global skills, appear as /slash-commands
 *   ~/.claude/commands/  — custom slash commands
 *   ~/.claude/agents/    — subagent definitions
 *   ~/.claude/rules/     — rules (.mdc sources installed as .md)
 *   ~/.claude/kenji-hooks/  — completion-gate.mjs, notify.mjs, statusline.mjs
 *   ~/.claude/settings.json — merged: completion Stop hook (same script as Cursor),
 *                             desktop Notification hook, statusLine (only if unset),
 *                             skillListingBudgetFraction (only if unset)
 *
 * Codex CLI and Gemini CLI paths:
 *   ~/.agents/skills/    — the USER skills directory both tools document
 *                          (Codex: https://developers.openai.com/codex/skills;
 *                          Gemini: https://geminicli.com/docs/cli/skills/, where
 *                          it is the alias that wins over ~/.gemini/skills/).
 *                          One shared copy, written once per run; the Cursor
 *                          mirror already writes the same set when it runs.
 *   ~/.codex/AGENTS.md, ~/.gemini/GEMINI.md — rules merged into one context file
 *   ~/.gemini/commands/  — the portable commands
 *   ~/.codex/prompts/    — the portable commands, only with --codex-prompts.
 *                          Codex CLI removed custom prompts in 0.117.0
 *                          (openai/codex#15941), so they are no longer written
 *                          by default. Existing prompt files are left alone.
 *
 * Profiles (profiles.json at the package root):
 *   --profile <csv> installs the named profiles' skills from skills/, plus core.
 *   A first install without --profile gets core; all installs everything. skills-cursor/ is not filtered.
 *   A command that names only skills outside the profile is skipped.
 *   A profile install is a merge. --prune removes the pack's skills outside
 *   the profile; it never removes a folder this pack does not ship.
 *   --skill wins over --profile.
 */

import {
  existsSync, mkdirSync, cpSync as cpSyncOnce, rmSync as rmSyncOnce, symlinkSync,
  readdirSync, statSync, lstatSync, realpathSync, rmdirSync, readFileSync, writeFileSync as writeFileSyncOnce,
  renameSync, chmodSync, readlinkSync,
} from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { createHash } from 'node:crypto';
import { join, resolve, dirname, basename, relative, sep } from 'node:path';
import { homedir, platform } from 'node:os';
import { fileURLToPath } from 'node:url';
import { bm25, readSkills, representation } from './skill-router.mjs';

// ---- transient Windows file locks -----------------------------------------
// An open editor watching ~/.cursor or ~/.claude, or an antivirus scan, can
// hold a file for a moment right after it is written. Windows then fails the
// next copy over it with EPERM or EBUSY, and one held file used to abort the
// run with the target half-copied. Retry the same codes graceful-fs retries on
// Windows, with a bounded backoff (about 2.75 s per file). symlinkSync stays
// unwrapped: its EPERM means "no symlink privilege" and place() must fall back
// to a copy at once.
const LOCK_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const LOCK_RETRIES = 10;
const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function retryLocked(fn) {
  if (platform() !== 'win32') return fn;
  return (...args) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return fn(...args);
      } catch (err) {
        if (!LOCK_CODES.has(err.code)) throw err;
        if (attempt > LOCK_RETRIES) {
          console.error(`\n  ${err.code}: another program is holding ${err.dest ?? err.path ?? 'a destination file'}.`);
          console.error('  Usually an open editor (Cursor, VS Code) or an antivirus scan. Close it and run the installer again.\n');
          throw err;
        }
        sleepSync(50 * attempt);
      }
    }
  };
}
const cpSync = retryLocked(cpSyncOnce);
const rmSync = retryLocked(rmSyncOnce);
const writeFileSync = retryLocked(writeFileSyncOnce);
const renameDir = retryLocked(renameSync);

// Write beside the file, then rename over it: a run killed in the middle leaves
// the old file or the new one, never half of one. A link keeps pointing where it
// did. If something holds the file so it cannot be replaced, write it in place.
const TMP_SUFFIX = '.kenji-tmp';
function writeAtomic(p, data) {
  const st = existsSync(p) ? statSync(p) : null;
  const real = st ? realpathSync(p) : p;
  const tmp = real + TMP_SUFFIX;
  writeFileSync(tmp, data, { flush: true });
  if (st) chmodSync(tmp, st.mode);
  for (let attempt = 1; attempt <= 4; attempt++) {
    try { renameSync(tmp, real); return; } catch (err) {
      if (!LOCK_CODES.has(err.code)) throw err;
      sleepSync(25 * attempt);
    }
  }
  writeFileSync(real, data);
  rmSync(tmp, { force: true });
}

const lstatOrNull = (p) => { try { return lstatSync(p); } catch { return null; } };
// Two paths to one folder (a link anywhere on the way) are one copy. Compare
// which folder they are, by volume and file id, not how they are spelled: on
// Windows a junction typed as c:\users\... resolves to a different string from
// C:\Users\..., and realpathSync keeps that spelling.
const statOrNull = (p) => { try { return statSync(p, { bigint: true }); } catch { return null; } };
const nativeReal = (p) => {
  try {
    const r = realpathSync.native(p);
    return process.platform === 'win32' || process.platform === 'darwin' ? r.toLowerCase() : r;
  } catch { return null; }
};
const sameFolder = (a, b) => {
  const x = statOrNull(a);
  const y = statOrNull(b);
  if (!x || !y) return false;
  if (x.ino !== 0n && y.ino !== 0n) return x.dev === y.dev && x.ino === y.ino;
  const ra = nativeReal(a);
  return ra !== null && ra === nativeReal(b);
};

const __dir = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);

// ---- tiny arg parser (supports `--flag`, `--key value`, `--key=value`) ----
// Strict on purpose: a bare run installs, so a typo (`--dryrun`) or a stray word
// (`doctor`) that was skipped used to become a real install.
const BOOLEAN_FLAGS = [
  'help', 'h', 'auto', 'cursor', 'claude', 'codex', 'codex-prompts', 'gemini', 'antigravity', 'all',
  'clean', 'mirror', 'force', 'no-backup', 'prune', 'list-profiles', 'link', 'dry-run', 'verify',
  'uninstall', 'yes', 'verbose', 'quiet', 'q', 'no-agents-mirror',
  'with-rules', 'no-rules', 'with-extras', 'no-extras', 'with-cursor-skills',
];
const VALUE_FLAGS = ['only', 'skill', 'profile', 'recommend'];     // need a value
const OPTIONAL_VALUE_FLAGS = ['restore', 'typecheck-hook'];        // may take one
const ONLY_GROUPS = ['skills', 'commands', 'agents', 'rules', 'hooks', 'statusline'];
const KNOWN_FLAGS = [...BOOLEAN_FLAGS, ...VALUE_FLAGS, ...OPTIONAL_VALUE_FLAGS];
const flags = new Set();
const opts = {};

/** Levenshtein distance, for "did you mean". */
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}
function usageError(message, word) {
  console.error(`✗ ${message}`);
  if (word) {
    const [best] = KNOWN_FLAGS.filter((f) => f.length > 1)
      .map((f) => ({ f, d: editDistance(word.replace(/^-+/, ''), f) })).sort((x, y) => x.d - y.d);
    if (best.d <= 2) console.error(`  Did you mean --${best.f}?`);
  }
  console.error('  Nothing was installed or changed. See every option: npx @kensaurus/skills@latest --help');
  process.exit(1);
}
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--') continue;
  if (a === '-h' || a === '-q') { flags.add(a.slice(1)); continue; }
  if (!a.startsWith('--')) usageError(`Unexpected word: ${a}`, a);
  const eq = a.indexOf('=');
  const k = eq === -1 ? a.slice(2) : a.slice(2, eq);
  if (!KNOWN_FLAGS.includes(k)) usageError(`Unknown option: --${k}`, k);
  if (BOOLEAN_FLAGS.includes(k)) {
    if (eq !== -1) usageError(`--${k} does not take a value.`);
    flags.add(k);
    continue;
  }
  if (eq !== -1) { opts[k] = a.slice(eq + 1); continue; }
  const next = argv[i + 1];
  if (next && !next.startsWith('-')) { opts[k] = next; i++; } else { flags.add(k); }
}
for (const k of ['only', 'skill', 'recommend']) {
  if (flags.has(k) || opts[k] === '') usageError(`--${k} needs a value.`);
}
if (opts.only !== undefined) {
  const bad = opts.only.split(',').map((s) => s.trim()).filter((s) => s && !ONLY_GROUPS.includes(s));
  if (bad.length) usageError(`--only does not know: ${bad.join(', ')}. Groups: ${ONLY_GROUPS.join(', ')}.`);
}
const has = (...names) => names.some((n) => flags.has(n) || n in opts);

if (has('help', 'h')) {
  console.log(`
kenji installer

Usage:
  npx @kensaurus/skills@latest                   Merge-install into ~/.cursor/ + ~/.agents/skills/
  npx @kensaurus/skills@latest --auto            Detect installed tools and install to each
  npx @kensaurus/skills@latest --claude          Install for Claude Code (~/.claude/) instead
  npx @kensaurus/skills@latest --codex           Install for Codex CLI (~/.agents/skills + ~/.codex/)
  npx @kensaurus/skills@latest --gemini          Install for Gemini CLI (~/.agents/skills + ~/.gemini/)
  npx @kensaurus/skills@latest --antigravity     Install skills for Antigravity CLI (~/.gemini/config/skills)
  npx @kensaurus/skills@latest --all             Install for all four supported tools
  npx @kensaurus/skills@latest --clean           Mirror: wipe and rebuild target paths from this repo
  npx @kensaurus/skills@latest --only skills      Install only some groups (skills,commands,agents,rules,hooks,statusline)
  npx @kensaurus/skills@latest --skill <name>     Install one skill by name
  npx @kensaurus/skills@latest --profile <csv>    Install only some profiles' skills (core always included)
  npx @kensaurus/skills@latest --list-profiles    Show the profiles and exit
  npx @kensaurus/skills@latest --recommend "fix flaky tests; speed up the landing page"
                                           Smallest profile set for your jobs (no writes)
  npx @kensaurus/skills@latest --link            Dev mode: symlink repo into ~/.cursor (live edits)
  npx @kensaurus/skills@latest --restore [stamp]  Restore a previous --clean backup (latest if omitted)
  npx @kensaurus/skills@latest --dry-run         Preview without changing anything
  npx @kensaurus/skills@latest --verify          Check files and hook registration (no writes)
  npx @kensaurus/skills@latest --uninstall       Remove what the installer wrote; shows the plan first
  npx @kensaurus/skills@latest --uninstall --claude   Only one agent (same target flags as install)

Flags:
  --auto              Detect installed tools (~/.cursor, ~/.claude, ~/.codex, ~/.gemini) and
                      install to each; falls back to Cursor if none are found.
  --cursor            Target Cursor explicitly (same as the bare default).
  --claude            Target Claude Code (~/.claude/) instead of Cursor.
  --codex             Target Codex CLI — skills → ~/.agents/skills, merged rules →
                      ~/.codex/AGENTS.md.
  --codex-prompts     With --codex: also write prompt ports → ~/.codex/prompts.
                      Only for Codex CLI before 0.117.0; newer releases removed
                      custom prompts. Off by default.
  --antigravity       Target Antigravity CLI — skills → ~/.gemini/config/skills. Found by
                      --auto when ~/.gemini/config exists. Not part of --all.
  --gemini            Target Gemini CLI — skills → ~/.agents/skills, merged rules →
                      ~/.gemini/GEMINI.md, command ports → ~/.gemini/commands.
  --all               Target all four supported tools in one run.
  --clean, --mirror   Wipe managed dirs first so target paths exactly mirror this repo.
  --no-backup         Skip the timestamped backup taken before a --clean wipe.
  --with-rules, --no-rules
                      Add or leave out the working rules. They load in every chat.
  --with-extras, --no-extras
                      Add or leave out the scripts that run by themselves: a check
                      before the agent stops, a desktop notice, a status line.
                      Without these flags the installer asks on a terminal. With
                      nobody to ask, it leaves both out and prints the command
                      that adds them. Your answer is kept for updates.
  --with-cursor-skills
                      With --claude: also add the skills written for Cursor.
  --only <csv>        Limit to a subset of: skills, commands, agents, rules, hooks,
                      statusline (Claude Code only). Naming rules, hooks or
                      statusline here counts as a yes. With --uninstall: rules,
                      or hooks,statusline, to remove only that part.
  --skill <name>      Install a single skill (implies --only skills). Wins over --profile.
  --profile <csv>     Install only the named profiles' skills from skills/, plus core.
                      Names come from profiles.json; all installs everything.
                      Without --profile, a first install gets core, and a computer
                      that already has more of the pack gets everything. skills-cursor/ skills install as before. A command
                      whose main skill is outside the profile is skipped. Also
                      applies to --verify. A merge: skills already installed stay.
  --prune             With --profile: remove the pack's skills outside the profile
                      from each skills directory written, by folder name. Each
                      removed folder is first copied to .kenji-pruned/<stamp>/
                      beside the skills directory (skip with --no-backup).
                      Commands whose main skill is pruned go the same way,
                      unless you edited them.
                      Folders this pack does not ship are never touched.
  --list-profiles     Print each profile's name, title, skill count and description.
  --recommend <jobs>  Jobs you do, separated by ; or new lines. Matches each to a
                      skill by keywords in the descriptions (or takes a skill
                      name as written), then prints the
                      smallest set of profiles that has every match, and the
                      install command. Writes nothing.
  --link              Symlink (junction on Windows) instead of copying — for repo dev.
  --restore [stamp]   Copy a backup under <target>/.kenji-backups/ back into place.
  --typecheck-hook [script]
                      Run from a repo root: add a background typecheck Stop hook
                      (asyncRewake) to ./.claude/settings.json. Script defaults to
                      typecheck or type-check. See skill audit-agent-speed.
  --dry-run           Show what would happen; make no changes.
  --verify            Read-only: fail if any packaged file is missing or
                      hash-mismatched at the destination, or if the Cursor
                      hooks.json or Claude settings.json does not register
                      the hooks (merge-compatible: extra personal files and
                      your own hooks are allowed).
  --uninstall         Undo the install. Removes this pack's files, restores the
                      files you had (settings.json, hooks.json, AGENTS.md,
                      GEMINI.md) as they were, and removes folders it created
                      when they are empty. It prints the plan and asks first;
                      outside a terminal, add --yes. With target flags, only
                      those agents. Installs before 2.11.0 have no record, so
                      it goes by name and content. Text it did not write is
                      copied to ~/.kenji/kept before it is removed.
  --yes               Do not ask: an install takes the recommended answers (rules
                      and extras yes), and --uninstall goes ahead.
  --verbose           With --uninstall or --dry-run, list every path. With an install,
                      also show how much room the skill names take in Claude Code.
  --quiet             Suppress install logs (errors still print).
  --no-agents-mirror  Write nothing to ~/.agents/skills: Cursor's skills go to
                      ~/.cursor/skills instead (the layout before 2.18.0, which
                      Grok Build's cloud sync can move away). With --codex or
                      --gemini those tools then get no kenji skills.

What gets installed (Cursor):
  ~/.agents/skills/       ← skills (skills/ + non-builtin skills-cursor/), shared with Codex and Gemini
  ~/.cursor/skills/       ← only with --no-agents-mirror; older pack copies are moved out
  ~/.cursor/commands/     ← slash commands
  ~/.cursor/agents/       ← subagent definitions
  ~/.cursor/rules/        ← working rules, if you say yes
  ~/.cursor/hooks.json    ← completion stop hook, if you say yes (your hooks are kept)
  ~/.cursor/mcp.json      ← MCP server template (only if missing; never overwritten)

What gets installed (Claude Code, with --claude or --all):
  ~/.claude/skills/       ← global skills (appear as /slash-commands)
  ~/.claude/commands/     ← custom slash commands (a name that is also a skill is
                            skipped: Claude Code lets the skill win)
  ~/.claude/agents/       ← subagent definitions
  ~/.claude/rules/        ← working rules, if you say yes
  ~/.claude/kenji-hooks/  ← if you say yes to the extras: completion-gate.mjs,
                            notify.mjs, statusline.mjs
  ~/.claude/settings.json ← merged, with the extras: completion Stop hook, desktop
                            Notification hook, statusLine (only if you have none);
                            always:
                            skillListingBudgetFraction (only if unset, and not
                            set with --profile: a smaller listing fits the
                            default). Your other settings and hooks are kept.

What gets installed (Codex CLI / Gemini CLI, with --codex, --gemini or --all):
  ~/.agents/skills/       ← skills: the user skills directory both tools read
                            (one shared copy; same set as the Cursor mirror)
  ~/.codex/AGENTS.md      ← two rules, in a marked block under your own text, if
                            you say yes
  ~/.codex/prompts/       ← only with --codex-prompts: portable commands as custom
                            prompts. Codex CLI removed custom prompts in 0.117.0
                            and uses the skills instead. Existing files are kept.
  ~/.gemini/GEMINI.md     ← the same block, if you say yes
  ~/.gemini/commands/     ← portable commands as TOML commands
  Subagents are not written for these tools.
  Existing AGENTS.md/GEMINI.md is backed up (.bak-<stamp>) before an update.
  `.trim());
  process.exit(0);
}

// ---- profiles (profiles.json at the package root) -------------------------
// { profiles: { <name>: { title, description, skills: [folder names] } } }.
// Returns null when the file is missing, so a plain install needs no profiles.
function loadProfiles() {
  const file = resolve(__dir, 'profiles.json');
  if (!existsSync(file)) return null;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    console.error(`✗ ${file} is not valid JSON.`);
    process.exit(1);
  }
  const profiles = parsed?.profiles;
  if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) {
    console.error(`✗ ${file} has no "profiles" object.`);
    process.exit(1);
  }
  return profiles;
}
const profileSkillList = (profile) => (Array.isArray(profile?.skills) ? profile.skills : []);

if (has('list-profiles')) {
  const profiles = loadProfiles();
  if (!profiles) {
    console.error('✗ --list-profiles: profiles.json is missing from this package.');
    process.exit(1);
  }
  const width = Math.max(3, ...Object.keys(profiles).map((n) => n.length));
  console.log('Profiles for --profile <name>[,<name>]. core is part of every profile, and is what a first install gets.\n');
  for (const [name, profile] of Object.entries(profiles)) {
    const count = profileSkillList(profile).length;
    const total = new Set([...profileSkillList(profiles.core), ...profileSkillList(profile)]).size;
    const withCore = name === 'core' ? '' : ` (${total} with core)`;
    console.log(`  ${name.padEnd(width)}  ${profile.title ?? name} — ${count} skill${count === 1 ? '' : 's'}${withCore}. ${profile.description ?? ''}`.trimEnd());
  }
  console.log(`  ${'all'.padEnd(width)}  Everything in skills/.`);
  process.exit(0);
}

// ---- recommend: smallest profile set for a workload ------------------------
// Each job goes to the skill whose /kenji index line (summary plus the phrases
// users type) ranks first by BM25, the same ranker scripts/eval-routing-offline
// measures. With five optional profiles there are 32 combinations, so the
// smallest one that holds every matched skill is found by trying them all.
if (has('recommend')) {
  const profiles = loadProfiles();
  if (!profiles?.core) {
    console.error('✗ --recommend: profiles.json with a core profile is missing from this package.');
    process.exit(1);
  }
  const jobs = opts.recommend.split(/[;\n]/).map((j) => j.trim()).filter(Boolean);
  const skills = readSkills(resolve(__dir, 'skills'));
  const names = skills.map((sk) => sk.name);
  const rank = bm25(skills.map((sk) => ({ id: sk.name, text: representation('index', sk, names) })));
  const matched = [];
  console.log('Each job and the skill that fits it best (keyword match on the descriptions; check it):');
  for (const job of jobs) {
    // A skill's own name is taken as is, so a wrong match can be corrected.
    if (names.includes(job)) {
      matched.push(job);
      console.log(`  "${job}" → ${job}`);
      continue;
    }
    const [best, next] = rank(job);
    if (!best || best.score <= 0) {
      console.log(`  "${job}" → no match. Describe it in English words the skills use, or ask /kenji.`);
      continue;
    }
    matched.push(best.id);
    console.log(`  "${job}" → ${best.id}${next?.score > 0 ? ` (next: ${next.id})` : ''}`);
  }
  const core = new Set(profileSkillList(profiles.core));
  const optional = Object.keys(profiles).filter((n) => n !== 'core');
  let bestSet = null;
  for (let mask = 0; mask < 1 << optional.length; mask++) {
    const chosen = optional.filter((_, i) => mask & (1 << i));
    const set = new Set(core);
    for (const n of chosen) for (const sk of profileSkillList(profiles[n])) set.add(sk);
    if (!matched.every((m) => set.has(m))) continue;
    if (!bestSet || set.size < bestSet.size || (set.size === bestSet.size && chosen.length < bestSet.chosen.length)) {
      bestSet = { chosen, size: set.size };
    }
  }
  console.log('');
  if (!matched.length) {
    console.log('Nothing matched, so core is the place to start: npx @kensaurus/skills@latest --auto --profile core');
  } else if (!bestSet) {
    console.log(`No profile holds every match; it takes all ${names.length} skills: npx @kensaurus/skills@latest --auto --profile all`);
  } else {
    const flag = bestSet.chosen.length ? bestSet.chosen.join(',') : 'core';
    console.log(`Smallest set with every match: core${bestSet.chosen.map((c) => ` + ${c}`).join('')}, ${bestSet.size} skills of ${names.length}.`);
    console.log(`Install it: npx @kensaurus/skills@latest --auto --profile ${flag}`);
  }
  process.exit(0);
}

if (has('quiet', 'q')) {
  console.log = () => {};
}
// Name the version first: `npx @kensaurus/skills` without @latest can run an
// older copy from the npx cache, and this line shows which one ran.
const PACK_VERSION = JSON.parse(readFileSync(resolve(__dir, 'package.json'), 'utf8')).version;
console.log(`kenji installer ${PACK_VERSION} (@kensaurus/skills)`);

const isDryRun = has('dry-run');
const isVerifyOnly = has('verify');
const isClean = has('clean', 'mirror', 'force');
const noBackup = has('no-backup');
const useLink = has('link');
const noAgentsMirror = has('no-agents-mirror');
const verifyFailures = [];

// ---- install ledger --------------------------------------------------------
// Every path a writing run touches is recorded once, before its first write:
// whether it existed, and, for a file the user may own too (settings.json,
// hooks.json, AGENTS.md, GEMINI.md, mcp.json), its bytes as they were. That is
// what lets --uninstall restore a user's file exactly instead of guessing.
// kinds: 'item'   named after something this pack ships: removed on uninstall
//        'merged' a file the user may own too: restored, or stripped of ours
//        'dir'    a folder the install had to create: removed if empty
//        'backup' a .bak-<stamp> copy the installer made of a file it changed
// Each new entry is on disk before the write it describes, so a run killed at
// any point leaves a ledger that covers everything it wrote. `pending` marks an
// entry whose write had not finished: what is there may still be the user's.
// `unfinished` names the targets of a run that has not reached its end.
// An 'item' that was already there is copied to ~/.kenji/kept first (`kept`), or,
// if it was a link, its target is noted (`linkTo`): --uninstall puts it back.
// `files` are the hashes of what was installed: a file with another hash holds an
// edit of the user's, and a file not listed is one they added. Neither is
// overwritten or removed without a copy in ~/.kenji/kept.
// `older` marks one found where a release without a ledger had been installed:
// that is most likely this pack's own old copy, so the copy is kept, not put back.
// `unsure` marks one installed before `files` was recorded.
const HOME = resolve(homedir());
const LEDGER_DIR = join(HOME, '.kenji');
const LEDGER_PATH = join(LEDGER_DIR, 'install-ledger.json');
const LOCK_PATH = join(LEDGER_DIR, 'install.lock');
const KEPT_ROOT = join(LEDGER_DIR, 'kept', new Date().toISOString().replace(/[:.]/g, '-'));
const inHome = (p) => p.startsWith(HOME + sep);
/** Where a copy of `p` is kept. */
const keptPath = (p) => join(KEPT_ROOT, relative(HOME, resolve(p)));
// Text files are hashed with line endings normalized: a Windows checkout with
// core.autocrlf=true carries CRLF while the npm tarball (built on Linux) is
// LF, and --verify must not report identical content as a mismatch.
const TEXT_EXT = /\.(md|mdc|mjs|js|cjs|ts|tsx|json|jsonc|txt|toml|ya?ml|sh|cmd|svg|css|html)$/i;
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
let ledger = null;

function readLedger() {
  try {
    const l = JSON.parse(readFileSync(LEDGER_PATH, 'utf8'));
    if (l && l.version === 1 && l.paths && typeof l.paths === 'object' && !Array.isArray(l.paths)) return l;
  } catch { /* no ledger yet, or a damaged one */ }
  return null;
}
/** A ledger is there and cannot be used. That is not the same as none: it means
 *  nothing says any more which files are the user's. */
const ledgerDamaged = () => lstatOrNull(LEDGER_PATH) !== null && !readLedger();

/** One run at a time writes the ledger. The lock names its process, so one left
 *  by a killed run is taken over. */
let lockHeld = false;
function takeLock() {
  if (lockHeld) return;
  const mine = `${process.pid} ${new Date().toISOString()}`;
  const holder = () => { try { return readFileSync(LOCK_PATH, 'utf8'); } catch { return ''; } };
  const running = (text) => {
    const pid = Number.parseInt(text, 10);
    if (!(pid > 0) || pid === process.pid) return false;
    try { process.kill(pid, 0); return true; } catch (err) { return err.code === 'EPERM'; }
  };
  const busy = () => {
    console.error(`✗ Another run of this installer is working in this home folder (process ${Number.parseInt(holder(), 10) || 'unknown'}). Nothing was changed.`);
    console.error(`  Wait for it to end, then try again. If none is running, delete ${LOCK_PATH}.`);
    process.exit(1);
  };
  mkdirSync(LEDGER_DIR, { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try { writeFileSyncOnce(LOCK_PATH, mine, { flag: 'wx' }); break; } catch (err) {
      if (err.code !== 'EEXIST' && !LOCK_CODES.has(err.code)) throw err;
      // An empty lock is one another run is writing at this moment.
      if (!holder()) sleepSync(100);
      if (attempt >= 5 || running(holder())) busy();
      rmSync(LOCK_PATH, { force: true });
    }
  }
  // Two runs can take over the same old lock: the one whose text stays has it.
  sleepSync(30);
  if (holder() !== mine) busy();
  lockHeld = true;
  process.on('exit', () => {
    try {
      if (holder() === mine) rmSyncOnce(LOCK_PATH, { force: true });
      if (!readdirSync(LEDGER_DIR).length) rmdirSync(LEDGER_DIR);
    } catch { /* the next run takes it over */ }
  });
}

/** Folders where a release that kept no ledger left its mark. Cursor, Codex and
 *  Gemini share ~/.agents, so a mark of any of them counts there. */
function olderInstallBases() {
  const hooks = (base) => [HOOK_DIR, LEGACY_HOOK_DIR].some((d) => existsSync(join(base, d)));
  // An install of the skills alone left no hooks. Nobody has ten skills of
  // their own under this pack's names.
  const skills = (dir) => existsSync(dir) && [...packSkillNames()].filter((n) => existsSync(join(dir, n))).length >= 10;
  const rules = (p) => existsSync(p) && statSync(p).isFile() && isGeneratedRules(readFileSync(p));
  const found = [
    (hooks(claudeBase) || skills(join(claudeBase, 'skills'))) && claudeBase,
    (hooks(cursorBase) || skills(join(cursorBase, 'skills'))) && cursorBase,
    skills(join(agentsBase, 'skills')) && agentsBase,
    rules(join(codexBase, 'AGENTS.md')) && codexBase,
    rules(join(geminiBase, 'GEMINI.md')) && geminiBase,
  ].filter(Boolean);
  return found.length ? [...found, agentsBase, antigravitySkillsDir].map((b) => resolve(b)) : [];
}
const underAny = (p, bases) => (bases ?? []).some((b) => p === b || p.startsWith(b + sep));

function flushLedger() {
  mkdirSync(LEDGER_DIR, { recursive: true });
  writeAtomic(LEDGER_PATH, JSON.stringify(ledger, null, 2) + '\n');
}

const union = (a, b) => [...new Set([...(a ?? []), ...b])].sort();

/** Say on disk that a run has begun, before it changes anything. */
function startLedger() {
  if (ledger) return;
  takeLock();
  if (ledgerDamaged()) {
    const aside = join(LEDGER_DIR, `install-ledger.damaged-${basename(KEPT_ROOT)}.json`);
    renameSync(LEDGER_PATH, aside);
    console.warn(`  [!] The install record could not be read. It is now ${aside}, and a new one starts here.`);
    console.warn(`      Copies of items of yours that an earlier install replaced, if any, are still in ${dirname(KEPT_ROOT)}.`);
    // The record was there, so there was an install, wherever it was.
    ledger = { version: 1, targets: [], paths: {}, older: [claudeBase, cursorBase, codexBase, geminiBase, agentsBase].map((b) => resolve(b)) };
  }
  ledger ??= readLedger();
  if (!ledger) {
    ledger = { version: 1, targets: [], paths: {} };
    const older = olderInstallBases();
    if (older.length) ledger.older = older;
  }
  if (ledger.unfinished) console.log(`  An earlier install (${ledger.unfinished.join(', ')}) did not finish; what it left is recorded.`);
  ledger.targets = union(ledger.targets, targets);
  ledger.unfinished = union(ledger.unfinished, targets);
  flushLedger();
}

const isGeneratedRules = (buf) => /^<!-- Generated by (cursor-)?kenji/.test(buf.toString('utf8'));
/** This pack's rules, alone in a file or under the user's own text. */
const hasRulesBlock = (buf) => /<!-- Generated by (cursor-)?kenji/.test(buf.toString('utf8'));
const RULES_END = '<!-- End of the kenji rules. Text outside this block is yours. -->';
/** The user's own part of an AGENTS.md or GEMINI.md that holds this pack's
 *  rules. `whole` is false for a file that has the start mark and no end mark. */
function splitRules(text) {
  const start = /<!-- Generated by (?:cursor-)?kenji/.exec(text);
  if (!start) return { ours: false, own: text, whole: true };
  const end = text.indexOf(RULES_END, start.index);
  // Only the blank lines the installer put there go, as many as are left.
  const own = text.slice(0, start.index).replace(/(?:\r?\n){1,2}$/, '');
  if (end === -1) return { ours: true, own, whole: false };
  const after = text.slice(end + RULES_END.length).replace(/^\r?\n/, '');
  const gap = own && after && !/\n$/.test(own) ? '\n' : '';
  return { ours: true, own: own + gap + after, whole: true };
}

/** `src`: what an 'item' is copied from, kept only while the copy is pending. */
function track(p, kind, { backupOf, edited, src } = {}) {
  // --typecheck-hook writes to one repo and is not part of the install.
  if (isDryRun || isVerifyOnly || has('typecheck-hook')) return;
  const key = resolve(p);
  if (!inHome(key)) return;
  startLedger();
  const known = ledger.paths[key];
  if (known) {
    // A run was killed before it wrote this file, and the user may have edited
    // it since: what is there now is the original to give back.
    if (kind === 'item') {
      // Likewise for a new item: something else is there now, so it is the user's.
      // One that is gone starts over, unless the entry holds an original.
      const gone = !lstatOrNull(key);
      if (known.kept || known.linkTo) return;
      if (!gone && (!known.pending || known.existed || onlyFromPack(key, known))) return;
    } else {
      const cur = known.pending && kind === 'merged' && existsSync(key) ? readFileSync(key) : null;
      if (!cur || sha(cur) === known.wrote || hasRulesBlock(cur)) return;
    }
  }
  const entry = { kind, existed: false };
  if (kind === 'item' || kind === 'merged') entry.pending = true;
  if (src) entry.src = relative(__dir, src).replace(/\\/g, '/');
  try {
    lstatSync(key);
    entry.existed = true;
    // Through a link too: the write goes to the file it points to.
    if (kind === 'merged' && statOrNull(key)?.isFile()) entry.original = readFileSync(key).toString('base64');
  } catch { /* not there yet */ }
  // Only this installer makes a folder of this name, so it is never the user's.
  if (kind === 'dir' && basename(key) === HOOK_DIR) entry.existed = false;
  if (backupOf) entry.backupOf = resolve(backupOf);
  if (backupOf) entry.edited = Boolean(edited);
  if (kind === 'item' && entry.existed && underAny(key, ledger.older)) entry.older = true;
  ledger.paths[key] = entry;
  flushLedger();
}

/** The ledger's items directly in `dir`, also when they are recorded under
 *  another name for the same folder. */
function itemsIn(l, dir) {
  const at = resolve(dir);
  const isIt = new Map();
  return Object.keys(l.paths).filter((k) => {
    if (l.paths[k].kind !== 'item') return false;
    const d = dirname(k);
    if (!isIt.has(d)) isIt.set(d, d === at || sameFolder(d, at));
    return isIt.get(d);
  });
}

const sameTree = (a, b) => treesMatch(a, b).ok && treesMatch(b, a).ok;

/** What is at `root` itself, links not followed: relative paths, '' for a file. */
function walkOwn(root) {
  const out = { files: [], dirs: [], links: [] };
  const walk = (rel) => {
    const st = lstatOrNull(rel ? join(root, rel) : root);
    if (!st) return;
    if (st.isSymbolicLink()) { out.links.push(rel); return; }
    if (!st.isDirectory()) { out.files.push(rel); return; }
    out.dirs.push(rel);
    for (const name of readdirSync(join(root, rel)).sort()) walk(rel ? `${rel}/${name}` : name);
  };
  walk('');
  return out;
}

/** What this version ships under the name of `p`: paths inside it ('' for a file) to where they come from. */
function shippedAt(p) {
  const name = basename(p);
  const group = basename(dirname(p));
  const from = name === HOOK_DIR || name === LEGACY_HOOK_DIR ? ['hooks']
    : group === 'skills' ? [`skills/${name}`, `skills-cursor/${name}`]
      : group === 'rules' ? [`rules/${name}`, `rules/${name.replace(/\.md$/, '.mdc')}`]
        : [`${group}/${name}`, `hooks/${name}`];
  const out = new Map();
  for (const f of from.map((x) => resolve(__dir, x)).filter((x) => existsSync(x))) {
    for (const rel of walkRelFiles(f)) if (!out.has(rel)) out.set(rel, rel ? join(f, rel) : f);
  }
  return out;
}

const inside = (p, rel) => (rel ? join(p, rel) : p);

/** Files at `p` that are neither what was installed, nor what this version
 *  ships (whole or cut off), nor as they were before the install. */
function foreignFiles(p, e) {
  const ships = shippedAt(p);
  return walkOwn(p).files.filter((rel) => {
    const at = inside(p, rel);
    const hash = fileHash(at);
    if (e?.files?.[rel] === hash) return false;
    if (e?.wrote && !rel && sha(readFileSync(at)) === e.wrote) return false;
    const from = ships.get(rel);
    if (from && (fileHash(from) === hash || cutShort(readFileSync(at), readFileSync(from)))) return false;
    const before = e?.kept && inside(e.keepAt, rel);
    return !(before && lstatOrNull(before)?.isFile() && fileHash(before) === hash);
  });
}

/** Copy these files of `p` to ~/.kenji/kept. Returns where they are. */
const setAsideNow = [];
function setAside(p, rels, { quiet = false } = {}) {
  if (!rels.length) return null;
  let to = keptPath(p);
  for (let n = 2; lstatOrNull(to); n++) to = `${keptPath(p)}.${n}`;
  for (const rel of rels) {
    mkdirSync(dirname(inside(to, rel)), { recursive: true });
    // The text, also when `p` is a link: the write goes through it.
    cpSync(realpathSync(inside(p, rel)), inside(to, rel));
  }
  if (!quiet) setAsideNow.push(p);
  return to;
}

/** Remove a copy in ~/.kenji/kept, and the folders that held only it. */
function dropKept(at) {
  rmSync(at, { recursive: true, force: true });
  for (let d = dirname(at); d.startsWith(LEDGER_DIR + sep); d = dirname(d)) try { rmdirSync(d); } catch { break; }
}

/** Other entries for the same item, under another name for its folder. */
const twinsOf = (l, key) => Object.keys(l.paths).filter((other) => other !== key && basename(other) === basename(key)
  && l.paths[other].kind === 'item' && sameFolder(dirname(other), dirname(key)));

/** Before an item is written over something that was already there: keep a copy
 *  of that outside the folders the agents read, so --uninstall can put it back.
 *  Until the copy is whole and recorded, nothing at `p` has been touched. */
function keepOriginal(p) {
  const key = resolve(p);
  const e = ledger?.paths[key];
  if (!e?.pending || !e.existed || e.kept || e.linkTo) return;
  const st = lstatOrNull(key);
  if (!st) return;
  if (st.isSymbolicLink()) {
    e.linkTo = readlinkSync(key);
    flushLedger();
    return;
  }
  // This pack's own copy: written a moment ago under another name for the same
  // folder, or the same content as now, left by a release that kept no ledger.
  const alias = twinsOf(ledger, key).some((other) => !(ledger.paths[other].pending && ledger.paths[other].existed && !ledger.paths[other].kept));
  const src = e.src && resolve(__dir, e.src);
  if (alias || (e.older && src && existsSync(src) && sameTree(src, key))) {
    e.existed = false;
    delete e.older;
    flushLedger();
    return;
  }
  if (e.keepAt) dropKept(e.keepAt);
  e.keepAt = keptPath(key);
  flushLedger();
  try {
    // Links in it are noted, not copied: what they point to is not in this folder.
    const own = walkOwn(key);
    for (const rel of own.dirs) mkdirSync(inside(e.keepAt, rel), { recursive: true });
    mkdirSync(dirname(e.keepAt), { recursive: true });
    for (const rel of own.files) cpSync(inside(key, rel), inside(e.keepAt, rel));
    if (own.links.length) e.links = own.links.map((rel) => ({ rel, to: readlinkSync(join(key, rel)) }));
  } catch (err) {
    console.error(`✗ Could not copy ${key} to ${e.keepAt} before replacing it (${err.code ?? err.message}). It was not changed.`);
    console.error('  The install stops here. Move it away yourself and run the install again, or run --uninstall to undo what was written.');
    process.exit(1);
  }
  e.kept = true;
  flushLedger();
  keptNow.push({ key, older: Boolean(e.older) });
}
const keptNow = [];

/** Make a link as it was. On Windows a folder link is made as a junction, which needs no privilege. */
function relink(to, at) {
  const isDir = statOrNull(resolve(dirname(at), to))?.isDirectory();
  try {
    symlinkSync(to, at, platform() === 'win32' ? (isDir === false ? 'file' : 'junction') : undefined);
  } catch (err) {
    console.warn(`  [!] Could not make the link ${at} → ${to} again (${err.code}). Make it yourself.`);
  }
}

/** The item at `p` was removed by the installer. An entry that holds the
 *  user's original stays, so --uninstall still puts that back. */
function forgetItem(p) {
  const key = resolve(p);
  const e = ledger?.paths[key];
  if (!e) return;
  if ((e.kept || e.linkTo) && !e.older) { delete e.pending; delete e.src; e.files = {}; } else delete ledger.paths[key];
  flushLedger();
}

/** Remove an item that carries one of this pack's names. What is not this
 *  pack's is recorded and copied first, like one that an install replaces.
 *  `keepAll`: also copy what is this pack's, for an item that has no successor. */
function takeOut(p, { keepAll = false } = {}) {
  const src = [`skills/${basename(p)}`, `skills-cursor/${basename(p)}`].map((x) => resolve(__dir, x)).find((x) => existsSync(x));
  track(p, 'item', { src });
  keepOriginal(p);
  const link = lstatOrNull(p)?.isSymbolicLink();
  if (!link) {
    const e = ledger?.paths[resolve(p)];
    if (keepAll && !e?.kept) setAside(p, walkOwn(p).files, { quiet: true });
    else setAside(p, foreignFiles(p, e));
  }
  rmSync(p, link ? { force: true } : { recursive: true, force: true });
  forgetItem(p);
}

/** The write of `p` is complete. `files`: the hashes of what was written. */
function settle(p, files) {
  const e = ledger?.paths[resolve(p)];
  if (!e) return;
  if (files) {
    if (!e.files && !e.pending) e.unsure = true;
    e.files = { ...e.files, ...files };
  }
  delete e.pending;
  delete e.src;
}

/** Is `got` the first part of `want`? Windows sets a file's length first, so a
 *  copy that was cut off can end in zeros. */
function cutShort(got, want) {
  let n = got.length;
  while (n && got[n - 1] === 0) n--;
  return n > 0 && got.length <= want.length && got.subarray(0, n).equals(want.subarray(0, n));
}

/** Is what is at `p`, where nothing was before and whose copy was cut short,
 *  only this pack's? Every file must be one of the pack's, whole, cut off or
 *  still empty. Anything else is the user's. */
function onlyFromPack(p, e) {
  if (e.wrote) return sha(readFileSync(p)) === e.wrote;
  const src = e.src && resolve(__dir, e.src);
  if (!src || !existsSync(src) || !existsSync(p) || statSync(src).isDirectory() !== statSync(p).isDirectory()) return false;
  return walkRelFiles(p).every((rel) => {
    const from = join(src, rel);
    if (!existsSync(from) || !statSync(from).isFile()) return false;
    const want = readFileSync(from);
    const got = readFileSync(join(p, rel));
    return got.equals(want) || cutShort(got, want) || (got.length <= want.length && got.every((b) => b === 0));
  });
}

/** Track every folder from home down to `dir` that the install is about to create. */
function trackParents(dir) {
  if (isDryRun || isVerifyOnly) return;
  const chain = [];
  for (let d = resolve(dir); inHome(d); d = dirname(d)) chain.push(d);
  for (const d of chain.reverse()) track(d, 'dir');
}

/** Record what `p` is about to hold, before it is written. */
function willWrite(p, content) {
  const e = ledger?.paths[resolve(p)];
  const hash = sha(content);
  if (!e || e.wrote === hash) return;
  e.wrote = hash;
  flushLedger();
}

/** The run for these targets reached its end (or, on --uninstall, is undone). */
function clearUnfinished(l, done) {
  const left = (l.unfinished ?? []).filter((t) => !done.has(t));
  if (left.length) l.unfinished = left;
  else delete l.unfinished;
}

function finishLedger() {
  if (!ledger) return;
  clearUnfinished(ledger, targets);
  if (!ledger.unfinished) delete ledger.older;
  flushLedger();
}


/** Cursor already ships these as managed builtins. Do not copy into
 *  ~/.cursor/skills — a same-name user copy shadows the builtin and
 *  shows up twice in the `/` picker. Claude still gets portable copies. */
const CURSOR_MANAGED_BUILTIN_SKILLS = new Set([
  'babysit',
  'canvas',
  'create-hook',
  'create-rule',
  'create-skill',
  'create-subagent',
  'migrate-to-skills',
  'shell',
  'split-to-prs',
  'statusline',
  'update-cli-config',
  'update-cursor-settings',
]);

/** Old skill directory → new skill directory. Empty until a rename ships.
 *  Tests may inject pairs via KENJI_RENAMED_SKILLS=old:new,old2:new2. */
const RENAMED_SKILLS = {
  'domain-modeling': 'docs-domain-modeling',
  'grilling': 'workflow-grilling',
};

function renamedSkillMap() {
  const map = { ...RENAMED_SKILLS };
  const extra = process.env.KENJI_RENAMED_SKILLS;
  if (!extra) return map;
  for (const pair of extra.split(',')) {
    const [oldName, newName] = pair.split(':').map((s) => s.trim());
    if (oldName && newName) map[oldName] = newName;
  }
  return map;
}

function shouldPruneRenamedSkills() {
  if (skillName) return false;
  if (onlyGroups && !onlyGroups.has('skills')) return false;
  return true;
}

function pruneRenamedSkills(skillsDest, label) {
  if (!shouldPruneRenamedSkills() || !skillsDest) return;
  const map = renamedSkillMap();
  for (const [oldName, newName] of Object.entries(map)) {
    const stale = join(skillsDest, oldName);
    if (!existsSync(stale)) continue;
    if (isDryRun) {
      console.log(`  [dry-run] prune renamed ${label} skill ${oldName} → ${newName}`);
      continue;
    }
    // The old name alone does not make it this pack's.
    if (ledger && !ledger.paths[resolve(stale)] && !underAny(resolve(stale), ledger.older)) {
      console.log(`  ${stale} was not installed by this pack, so it stays. (This pack once had a skill of that name, now ${newName}.)`);
      continue;
    }
    takeOut(stale);
  }
}

/** Left the pack in 3.0.0: each lost two blind comparisons with the plain model
 *  and won none (ADR-0030, docs/PROOF.md). An update moves the user's copy to
 *  ~/.kenji/kept, edits included. */
const RETIRED = {
  skills: ['audit-security', 'complete-everything', 'debug-error', 'docs-adr', 'workflow-housekeep', 'workflow-release-prep'],
  commands: ['adr.md', 'complete-everything.md', 'debug-issue.md', 'release-prep.md', 'update-deps.md'],
};

const retiredNow = new Set();
function pruneRetired(dest, group, label) {
  if (skillName || (onlyGroups && !onlyGroups.has(group)) || !dest) return;
  // A preview has no record of its own: it reads the one there is.
  const record = ledger ?? readLedger() ?? { paths: {}, older: olderInstallBases() };
  for (const name of RETIRED[group]) {
    const stale = join(dest, name);
    if (!lstatOrNull(stale)) continue;
    // The name alone does not make it this pack's.
    // An entry that only holds what the user had there before is no install.
    const e = record.paths[resolve(stale)];
    const recorded = Boolean(e) && !((e.kept || e.linkTo) && e.files && !Object.keys(e.files).length);
    if (!recorded && !underAny(resolve(stale), record.older)) continue;
    // Once only: a copy the user put back is theirs. One that is on record again
    // came from an older release of this pack, so it goes again.
    if (!recorded && record.retired?.includes(resolve(stale))) continue;
    if (isDryRun) { console.log(`  [dry-run] move ${label} ${group.slice(0, -1)} ${basename(name, '.md')}, which left this pack, to ${KEPT_ROOT}`); continue; }
    takeOut(stale, { keepAll: true });
    ledger.retired = union(ledger.retired, [resolve(stale)]);
    flushLedger();
    retiredNow.add(group === 'skills' ? name : `/${basename(name, '.md')}`);
  }
}

/** Old rule file → new rule file. Pruned in ~/.cursor/rules (.mdc) and
 *  ~/.claude/rules (.md) on merge installs, mirroring RENAMED_SKILLS. */
const RENAMED_RULES = {
  'composer-2.5-execution.mdc': 'approved-plan-execution.mdc',
};

function pruneRenamedRules(rulesDest, label, { renameMdc = false } = {}) {
  if (skillName || (onlyGroups && !onlyGroups.has('rules')) || !rulesDest) return;
  for (const [oldName, newName] of Object.entries(RENAMED_RULES)) {
    const file = renameMdc ? oldName.replace(/\.mdc$/, '.md') : oldName;
    const stale = join(rulesDest, file);
    if (!existsSync(stale)) continue;
    if (isDryRun) { console.log(`  [dry-run] prune renamed ${label} rule ${file} → ${newName}`); continue; }
    setAside(stale, foreignFiles(stale, ledger?.paths[resolve(stale)]));
    rmSync(stale, { force: true });
    forgetItem(stale);
  }
  // Rules that stopped going to Claude Code (ADR-0030).
  if (renameMdc && part.rules.has('claude')) {
    for (const name of CLAUDE_RULES_EXCLUDE) {
      const stale = join(rulesDest, name.replace(/\.mdc$/, '.md'));
      const mine = ledger?.paths[resolve(stale)];
      if (!mine || !existsSync(stale)) continue;
      if (isDryRun) { console.log(`  [dry-run] remove ${label} rule ${basename(stale)}: it is for Cursor`); continue; }
      takeOut(stale);
    }
  }
  // Per-project rule bundles that older installers copied into the global rules
  // dir, where their always/glob rules fire in every project. Only files this
  // pack ships are removed; a user's own file in the folder stays.
  for (const bundle of PROJECT_RULE_BUNDLES) {
    const src = resolve(__dir, 'rules', bundle);
    const dest = join(rulesDest, bundle);
    if (!existsSync(src) || !existsSync(dest) || !statSync(dest).isDirectory()) continue;
    for (const f of readdirSync(src)) {
      const names = renameMdc && f.endsWith('.mdc') ? [f, f.slice(0, -4) + '.md'] : [f];
      for (const name of names) {
        const p = join(dest, name);
        if (!existsSync(p)) continue;
        if (isDryRun) { console.log(`  [dry-run] prune per-project ${label} rule ${bundle}/${name}`); continue; }
        if (fileHash(p) !== fileHash(join(src, f))) setAside(p, ['']);
        rmSync(p, { force: true });
      }
    }
    if (!isDryRun && readdirSync(dest).length === 0) rmSync(dest, { recursive: true, force: true });
  }
}

/** Old command file → new name. A stale copy is pruned only while it still
 *  carries a description this pack shipped, so a user's own file of the same
 *  name stays. */
const RENAMED_COMMANDS = {
  'plan.md': {
    to: 'plan-mode.md',
    descriptions: [
      'Research, clarify requirements, and produce an approved implementation plan before writing code (Cursor Plan Mode)',
    ],
  },
};

// Merge installs never delete, so leftovers from older releases stay unless
// pruned: renamed commands, and per-project command bundles that older
// installers copied into the global commands dir (where they register as
// /<bundle>:<name> in every project). Only files this pack ships are removed.
function pruneStaleCommands(commandsDest, label) {
  if (skillName || (onlyGroups && !onlyGroups.has('commands')) || !commandsDest || !existsSync(commandsDest)) return;
  for (const [oldName, { to, descriptions }] of Object.entries(RENAMED_COMMANDS)) {
    const stale = join(commandsDest, oldName);
    if (!existsSync(stale)) continue;
    const { description } = parseFrontmatter(readFileSync(stale, 'utf8'));
    if (!descriptions.includes(description)) continue;
    if (isDryRun) { console.log(`  [dry-run] prune renamed ${label} command ${oldName} → ${to}`); continue; }
    rmSync(stale, { force: true });
  }
  for (const bundle of PROJECT_RULE_BUNDLES) {
    const src = resolve(__dir, 'commands', bundle);
    const dest = join(commandsDest, bundle);
    if (!existsSync(src) || !existsSync(dest) || !statSync(dest).isDirectory()) continue;
    for (const f of readdirSync(src)) {
      const p = join(dest, f);
      if (!existsSync(p)) continue;
      if (isDryRun) { console.log(`  [dry-run] prune per-project ${label} command ${bundle}/${f}`); continue; }
      if (fileHash(p) !== fileHash(join(src, f))) setAside(p, ['']);
      rmSync(p, { force: true });
    }
    if (!isDryRun && readdirSync(dest).length === 0) rmSync(dest, { recursive: true, force: true });
  }
  // Claude Code gives a skill precedence over a same-name commands/*.md, so
  // the command copy is unreachable there and only pads the skill listing.
  // Remove this pack's own copies; a user's edited copy is left alone.
  if (label === 'Claude') {
    for (const name of shadowedCommandNames()) {
      const dest = join(commandsDest, `${name}.md`);
      const src = resolve(__dir, 'commands', `${name}.md`);
      if (!existsSync(dest) || !existsSync(src)) continue;
      const same = readFileSync(dest, 'utf8').replace(/\r\n/g, '\n') === readFileSync(src, 'utf8').replace(/\r\n/g, '\n');
      if (!same) continue;
      if (isDryRun) { console.log(`  [dry-run] prune ${label} command ${name}.md (shadowed by the skill)`); continue; }
      rmSync(dest, { force: true });
    }
  }
}

// ---- target resolution -----------------------------------------------------
// Backward compatible: a bare invocation still installs Cursor only.
//   --auto           detect installed tools (~/.cursor, ~/.claude, ~/.codex, ~/.gemini)
//                    and install to each; falls back to Cursor if none are found.
//   --all            force all four supported targets, installed or not.
//   --cursor/--claude/--codex/--gemini   explicit target(s); combine freely.
const codexBase = join(homedir(), '.codex');    // Codex CLI reads ~/.codex/AGENTS.md
const geminiBase = join(homedir(), '.gemini');  // Gemini CLI reads ~/.gemini/GEMINI.md
const cursorBase = join(homedir(), '.cursor');
const agentsBase = join(homedir(), '.agents');   // ~/.agents/skills/: Codex + Gemini user skills, Cursor mirror
const claudeBase = join(homedir(), '.claude');

// Antigravity CLI (Google's successor to Gemini CLI for most users) reads user
// skills from ~/.gemini/config/skills (https://antigravity.google/docs/skills).
// Its docs do not say it reads ~/.agents/skills at user level, so it gets its
// own copy. It is opt-in or auto-detected, and not part of --all (ADR-0001).
const antigravitySkillsDir = join(geminiBase, 'config', 'skills');
const explicitTargets = ['cursor', 'claude', 'codex', 'gemini', 'antigravity'].filter((t) => has(t));
let targets;
if (has('all')) {
  targets = new Set(['cursor', 'claude', 'codex', 'gemini']);
} else if (has('auto')) {
  targets = detectTools();
  if (targets.size === 0) targets = new Set(['cursor']);
} else if (explicitTargets.length) {
  targets = new Set(explicitTargets);
} else {
  targets = new Set(['cursor']); // backward-compatible default
}
const wantCursor = targets.has('cursor');
const wantClaude = targets.has('claude');
const wantCodex = targets.has('codex');
const wantGemini = targets.has('gemini');
const wantAntigravity = targets.has('antigravity');

if (has('auto')) {
  console.log(`Auto-detected targets: ${[...targets].join(', ') || '(none — defaulting to Cursor)'}`);
}

const ALL_DIRS = [
  { src: 'skills',        dest: 'skills'   },
  { src: 'skills-cursor', dest: 'skills'   },  // merge cursor-specific skills
  { src: 'commands',      dest: 'commands' },
  { src: 'agents',        dest: 'agents'   },
  { src: 'rules',         dest: 'rules'    },
];

// Per-project bundles: copied into a specific repo's .cursor/rules and
// .cursor/commands by the user (see each bundle's README), never into the
// global dirs — their always/glob rules would fire in every project, and a
// global commands copy registers the bundle's README.md as /<bundle>:README.
const PROJECT_RULE_BUNDLES = new Set(['native-rn-monorepo', 'project-starter']);

// Installed folder names. Releases before 2.0.0 shipped as cursor-kenji and
// used the legacy names; installs migrate them (ADR-0013).
const HOOK_DIR = 'kenji-hooks';
const LEGACY_HOOK_DIR = 'cursor-kenji-hooks';
const BACKUPS_DIR = '.kenji-backups';
const PARTIAL = '.partial'; // a backup whose copy has not finished
const LEGACY_BACKUPS_DIR = '.cursor-kenji-backups';
// Matches the managed completion-gate entry under either folder name.
const MANAGED_GATE = /(?:cursor-)?kenji-hooks[\\/]completion-gate\.mjs/;
const MANAGED_NOTIFY = /kenji-hooks[\\/]notify\.mjs/;
const MANAGED_STATUSLINE = /kenji-hooks[\\/]statusline\.mjs/;
// Notification types worth a desktop alert: a tool call waiting for approval,
// Claude idle for a minute, a background session waiting or finished
// (https://code.claude.com/docs/en/hooks, read 2026-10-19).
const NOTIFY_MATCHER = 'permission_prompt|idle_prompt|agent_needs_input|agent_completed';
// Claude Code shows the skill listing against 1% of the context window by
// default and drops descriptions from the least-used skills when over budget
// (https://code.claude.com/docs/en/skills, read 2026-10-19). 3% keeps every
// description of this pack on a 1M-context session with built-ins alongside.
const CLAUDE_SKILL_BUDGET = 0.03;

// ---- typecheck-hook mode: per-repo background typecheck (audit-agent-speed) --
// Writes into the current repo only, never a global config: a global Stop hook
// would run in every repo, including ones without the script.
if (has('typecheck-hook')) {
  const repo = process.cwd();
  const pkgPath = join(repo, 'package.json');
  if (!existsSync(join(repo, '.git')) || !existsSync(pkgPath)) {
    console.error('--typecheck-hook: run it from a repo root that has .git and package.json.');
    process.exit(1);
  }
  const scripts = JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {};
  const script = typeof opts['typecheck-hook'] === 'string'
    ? opts['typecheck-hook']
    : ['typecheck', 'type-check'].find((name) => name in scripts);
  if (!script || !(script in scripts)) {
    console.error(`--typecheck-hook: package.json has no ${script ? `"${script}"` : '"typecheck" or "type-check"'} script. Pass the name: --typecheck-hook <script>.`);
    process.exit(1);
  }

  const source = resolve(__dir, 'skills', 'audit-agent-speed', 'scripts', 'stop-typecheck.mjs');
  const destScript = join(repo, '.claude', 'hooks', 'stop-typecheck.mjs');
  const settingsPath = join(repo, '.claude', 'settings.json');
  let settings = {};
  if (existsSync(settingsPath)) {
    try {
      settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    } catch {
      console.error(`--typecheck-hook: ${settingsPath} is not valid JSON; nothing changed.`);
      process.exit(1);
    }
  }
  if (!settings.hooks || typeof settings.hooks !== 'object') settings.hooks = {};
  const managed = /stop-typecheck\.mjs/;
  const groups = (Array.isArray(settings.hooks.Stop) ? settings.hooks.Stop : [])
    .map((group) => ({ ...group, hooks: (group?.hooks ?? []).filter((h) => !managed.test(String(h?.command ?? ''))) }))
    .filter((group) => group.hooks.length > 0);
  const blocking = groups.flatMap((g) => g.hooks).filter((h) => !h.async && !h.asyncRewake && /typecheck|type-check|tsc\b/.test(String(h.command ?? '')));
  settings.hooks.Stop = [
    ...groups,
    { hooks: [{ type: 'command', command: `node "$CLAUDE_PROJECT_DIR/.claude/hooks/stop-typecheck.mjs" ${script}`, asyncRewake: true, timeout: 600 }] },
  ];

  if (isDryRun) {
    console.log(`  [dry-run] ${source} → ${destScript}`);
  } else {
    mkdirSync(dirname(destScript), { recursive: true });
    writeFileSync(destScript, readFileSync(source));
  }
  const status = writeManagedFile(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  console.log(`${isDryRun ? '[dry-run] ' : '✓ '}Background typecheck Stop hook (${script}) → ${settingsPath} (${status})`);
  for (const h of blocking) {
    console.log(`  [!] A blocking typecheck Stop hook is still registered: ${h.command}\n      Remove it; the background hook replaces it.`);
  }
  process.exit(0);
}

// ---- restore mode ----------------------------------------------------------
if (has('restore')) {
  const restoreBase = wantClaude && !wantCursor ? claudeBase : cursorBase;
  const backupsRoot = [BACKUPS_DIR, LEGACY_BACKUPS_DIR]
    .map((dir) => join(restoreBase, dir))
    .find((dir) => existsSync(dir)) ?? join(restoreBase, BACKUPS_DIR);
  const stamp = typeof opts.restore === 'string'
    ? opts.restore
    : (existsSync(backupsRoot)
        ? readdirSync(backupsRoot).filter((n) => !n.endsWith(PARTIAL) && statSync(join(backupsRoot, n)).isDirectory()).sort().pop()
        : null);
  if (!stamp) { console.error('No backups found under ' + backupsRoot); process.exit(1); }
  const snap = join(backupsRoot, stamp);
  if (!existsSync(snap)) { console.error('Backup not found: ' + snap); process.exit(1); }
  if (!isDryRun) takeLock();
  const saved = isDryRun ? null : readLedger();
  // The ledger's entries for the items that --clean moved into this backup.
  // Backups made up to 2.22.0 have none.
  const then = saved?.cleaned?.[resolve(snap)];
  const beforeRestore = (from, to, merge) => {
    if (!statSync(from).isDirectory()) return;
    const back = new Set(readdirSync(from));
    // What is there now and not in the backup gets a copy: it is about to go.
    for (const name of lstatOrNull(to) ? readdirSync(to) : []) {
      const cur = join(to, name);
      if (merge && !back.has(name)) continue;
      const lost = foreignFiles(cur, saved?.paths[resolve(cur)]).filter((rel) => {
        const kept = inside(join(from, name), rel);
        return !lstatOrNull(kept)?.isFile() ? !merge : fileHash(kept) !== fileHash(inside(cur, rel));
      });
      setAside(cur, lost);
      for (const rel of walkOwn(cur).links) {
        if (!lstatOrNull(inside(join(from, name), rel))) console.log(`  [!] The link ${inside(cur, rel)} → ${readlinkSync(inside(cur, rel))} is not in the backup, so it goes. What it points to stays.`);
      }
    }
    if (!saved) return;
    // An entry made after the backup would have --uninstall delete what is put
    // back here, or a later item of the user's under a name that is now gone.
    for (const key of itemsIn(saved, to)) {
      const e = saved.paths[key];
      const name = basename(key);
      if (merge && !back.has(name)) continue;
      if (back.has(name) && !then) { delete e.files; e.unsure = true; } else if (!(e.kept || e.linkTo)) delete saved.paths[key];
    }
    for (const [name, { key, entry }] of Object.entries(then ?? {})) {
      if (dirname(name) === basename(to) && back.has(basename(name))) saved.paths[key] = entry;
    }
    writeAtomic(LEDGER_PATH, JSON.stringify(saved, null, 2) + '\n');
  };

  let restored = 0;
  for (const dest of readdirSync(snap)) {
    const from = join(snap, dest);
    const to = join(restoreBase, dest);
    // A skills folder that is also ~/.agents/skills (one linked to the other)
    // holds skills of other tools and newer ones of the user's: the backup is
    // merged back into it, and nothing in it is removed.
    if (dest === 'skills' && sameFolder(to, join(agentsBase, 'skills'))) {
      if (isDryRun) {
        console.log(`  [dry-run] merge ${from} → ${to} (shared with ${join(agentsBase, 'skills')}: nothing removed)`);
      } else {
        beforeRestore(from, to, true);
        for (const entry of readdirSync(from)) {
          const target = join(to, entry);
          if (lstatOrNull(target)?.isSymbolicLink()) rmSync(target, { force: true });
          cpSync(join(from, entry), target, { recursive: true });
        }
        console.log(`  merged ${from} into ${to}: it is the same folder as ${join(agentsBase, 'skills')}, so skills not in the backup stay`);
      }
      restored++;
      continue;
    }
    if (isDryRun) {
      console.log(`  [dry-run] restore ${from} → ${to}`);
    } else {
      beforeRestore(from, to, false);
      rmSync(to, lstatOrNull(to)?.isSymbolicLink() ? { force: true } : { recursive: true, force: true });
      cpSync(from, to, { recursive: true });
    }
    restored++;
  }
  console.log(`${isDryRun ? '[dry-run] ' : '✓ '}Restored ${restored} dir(s) from ${snap}`);
  if (setAsideNow.length) console.log(`  ${setAsideNow.length} item(s) held files or edits of yours that are not in the backup. Copies are in ${KEPT_ROOT}.`);
  process.exit(0);
}

// ---- selection (--only / --skill) ------------------------------------------
const skillName = typeof opts.skill === 'string' ? opts.skill : null;
let onlyGroups = null;
if (typeof opts.only === 'string') onlyGroups = new Set(opts.only.split(',').map((s) => s.trim()).filter(Boolean));
if (skillName) onlyGroups = new Set(['skills']);

const DIRS = ALL_DIRS.filter((d) => !onlyGroups || onlyGroups.has(d.dest));

// ---- selection (--profile / --prune) ---------------------------------------
// profileSkills is null for `all` (no filtering) and under --skill, which wins.
// Otherwise it is the union of the named profiles' skills plus core.
let profileNames = null;
let profileSkills = null;
if (has('profile')) {
  const asked = typeof opts.profile === 'string'
    ? [...new Set(opts.profile.split(',').map((s) => s.trim()).filter(Boolean))]
    : [];
  const profiles = asked.length === 1 && asked[0] === 'all' ? {} : loadProfiles();
  if (!profiles) {
    console.error('✗ --profile: profiles.json is missing from this package, so only --profile all works.');
    process.exit(1);
  }
  const valid = [...Object.keys(profiles).filter((n) => n !== 'all'), 'all'];
  const unknown = asked.filter((n) => n !== 'all' && !(n in profiles));
  if (!asked.length || unknown.length) {
    console.error(asked.length ? `✗ Unknown profile: ${unknown.join(', ')}.` : '✗ --profile needs a name.');
    console.error(`  Valid profiles: ${valid.join(', ')}. Combine with commas: --profile web,mobile.`);
    process.exit(1);
  }
  if (!asked.includes('all') && !skillName) {
    profileNames = asked;
    profileSkills = new Set(profileSkillList(profiles.core));
    for (const name of asked) for (const skill of profileSkillList(profiles[name])) profileSkills.add(skill);
  }
}
const wantPrune = has('prune');
const doPrune = wantPrune && profileSkills !== null && (!onlyGroups || onlyGroups.has('skills'));
if (wantPrune && !doPrune && !isVerifyOnly) {
  console.log('  --prune does nothing here: it needs --profile with a profile other than all, and the skills group.');
}

// ---- two parts the user decides about (ADR-0030) ----------------------------
// The rules are read in every session and the extras run scripts, so neither
// goes in without a yes: an answer, a flag, or an install that has them
// already. Skills, commands and subagents do nothing until they are used.
const PARTS = { rules: ['rules'], extras: ['hooks', 'statusline'] };
const PART_TOOLS = { rules: ['cursor', 'claude', 'codex', 'gemini'], extras: ['cursor', 'claude'] };
const TOOL_NAMES = { cursor: 'Cursor', claude: 'Claude Code', codex: 'Codex CLI', gemini: 'Gemini CLI' };
/** Group → tools it is installed for in this run. */
const part = { rules: new Set(), hooks: new Set(), statusline: new Set() };
/** What to tell the user about each part: tool lists by what was decided. */
const partNote = { rules: {}, extras: {} };
// Cursor's search tools, and a fallback for when they hang: of no use here.
const CLAUDE_RULES_EXCLUDE = new Set(['shell-first-search.mdc']);

const ruleNames = () => readdirSync(resolve(__dir, 'rules')).filter((n) => n.endsWith('.mdc'));
function noteChoice(into, name, tool, value) {
  into.choices ??= {};
  into.choices[name] ??= {};
  if (value) into.choices[name][tool] = value;
  else delete into.choices[name][tool];
}

/** Is this group already installed for the tool, by this pack? */
function hasGroup(group, tool, saved) {
  const base = { cursor: cursorBase, claude: claudeBase, codex: codexBase, gemini: geminiBase }[tool];
  const text = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
  if (group === 'rules') {
    if (tool === 'codex' || tool === 'gemini') return hasRulesBlock(text(join(base, tool === 'codex' ? 'AGENTS.md' : 'GEMINI.md')));
    const there = ruleNames().map((n) => join(base, 'rules', tool === 'claude' ? n.replace(/\.mdc$/, '.md') : n)).filter((p) => existsSync(p));
    // One file may share a name by chance; two are this pack's.
    return there.length > 1 || there.some((p) => saved?.paths[resolve(p)]);
  }
  const config = text(join(base, tool === 'claude' ? 'settings.json' : 'hooks.json'));
  const script = (name) => existsSync(join(base, HOOK_DIR, name));
  if (group === 'statusline') return tool === 'claude' && (MANAGED_STATUSLINE.test(config) || script('statusline.mjs'));
  return MANAGED_GATE.test(config) || MANAGED_NOTIFY.test(config) || script('completion-gate.mjs') || existsSync(join(base, LEGACY_HOOK_DIR));
}

/** Roughly what the rules cost in every session, for the tool that reads most. */
function rulesTokens(tools) {
  const size = (n) => statSync(resolve(__dir, 'rules', n)).size;
  const front = (n) => readFileSync(resolve(__dir, 'rules', n), 'utf8').split('\n---')[0];
  const read = {
    cursor: () => ruleNames().filter((n) => /alwaysApply: true/.test(front(n))),
    claude: () => ruleNames().filter((n) => !CLAUDE_RULES_EXCLUDE.has(n) && !/^paths:/m.test(front(n))),
    codex: () => ruleNames().filter((n) => !RULES_EXCLUDE.has(n)),
  };
  read.gemini = read.codex;
  const most = Math.max(...tools.map((t) => read[t]().reduce((sum, n) => sum + size(n), 0)));
  return tokenText(most);
}

/** Claude Code itself counts 3 characters a token for current models (ADR-0010). */
const tokenText = (chars) => `about ${(Math.ceil(chars / 300) * 100).toLocaleString('en-US')} tokens`;

/** What the one-line descriptions of the chosen skills add to each session. */
function descriptionTokens() {
  const fronts = agentsSkillItems().map((it) => [it.outName, readFileSync(join(it.itemSrc, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n').split('\n---')[0]]);
  const length = ([name, front]) => name.length + (/^description:([\s\S]*?)(?=\n[\w-]+:|$(?![\s\S]))/m.exec(front)?.[1].replace(/\s+/g, ' ').length ?? 0) + 4;
  return tokenText(fronts.filter(([, front]) => !/^disable-model-invocation:\s*true/m.test(front)).reduce((sum, f) => sum + length(f), 0));
}

const listText = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const toolText = (tools) => listText(tools.map((t) => TOOL_NAMES[t]));
const PART_TEXT = {
  rules: (tools) => [
    `Rules for ${toolText(tools)}: short instructions the agent reads in every session (${rulesTokens(tools)}).`,
    'They tell it to test its work before it says "done", and to ask before it changes a live site or its data.',
    'They apply in all your projects. A project’s own instructions win over them.',
  ],
  extras: (tools) => (tools.includes('claude')
    ? [
      `Helpers for ${toolText(tools)}: small scripts that run on this computer. They send nothing anywhere.`,
      'Stop check: keeps the agent working until its checklist is done, only while it runs /burndown-full.',
      'Desktop alerts: tell you when Claude Code needs an answer. Status line: shows model, cost and usage.',
    ]
    : [
      'Stop check for Cursor: a small script that runs on this computer and sends nothing anywhere.',
      'It keeps the agent working until its checklist is done, only while it runs /burndown-full.',
    ]),
};
const PART_FLAG = { rules: 'rules', extras: 'extras' };
const PART_REMOVE = { rules: '--uninstall --only rules', extras: '--uninstall --only hooks,statusline' };

async function chooseParts() {
  const saved = readLedger();
  const person = process.env.KENJI_TEST_TTY === '1' || Boolean(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI);
  const canAsk = person && !has('quiet', 'q') && !isDryRun && !isVerifyOnly;
  const questions = [];
  for (const [name, groups] of Object.entries(PARTS)) {
    const note = partNote[name];
    const put = (key, tool) => (note[key] ??= []).push(tool);
    for (const tool of PART_TOOLS[name].filter((t) => targets.has(t))) {
      const mine = groups.filter((g) => g !== 'statusline' || tool === 'claude');
      const add = (list) => { for (const g of list) part[g].add(tool); };
      if (onlyGroups) {
        const named = mine.filter((g) => onlyGroups.has(g));
        add(named);
        if (named.length) put('named', tool);
        continue;
      }
      const present = mine.filter((g) => hasGroup(g, tool, saved));
      if (has(`no-${name}`)) { put(present.length ? 'left' : 'no', tool); continue; }
      if (has(`with-${name}`)) { add(mine); put('yes', tool); continue; }
      if (saved?.choices?.[name]?.[tool] === 'no') { put(present.length ? 'left' : 'before', tool); continue; }
      if (present.length) { add(present); put('updated', tool); continue; }
      // A check asks nothing, so a yes there adds nothing to look for.
      if (has('yes') && !isVerifyOnly) { add(mine); put('yes', tool); continue; }
      put('open', tool);
    }
    if (note.open && canAsk) questions.push(name);
  }
  if (!questions.length) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const lines = rl[Symbol.asyncIterator]();
  console.log(`\n${questions.length === 1 ? 'One part is' : 'Two parts are'} your choice. You can add or remove ${questions.length === 1 ? 'it' : 'them'} later.`);
  for (const name of questions) {
    const tools = partNote[name].open;
    console.log(`\n${PART_TEXT[name](tools).join('\n')}`);
    let yes;
    while (yes === undefined) {
      process.stdout.write(`Add ${name === 'rules' ? 'the rules' : tools.includes('claude') ? 'the helpers' : 'the stop check'}? Recommended: yes. [Y/n] `);
      const { value, done } = await lines.next();
      if (done) {
        console.log('\nStopped. Nothing was installed or changed.');
        process.exit(1);
      }
      const answer = value.trim().toLowerCase();
      if (['', 'y', 'yes'].includes(answer)) yes = true;
      else if (['n', 'no'].includes(answer)) yes = false;
      else console.log('Please type y or n.');
    }
    if (yes) for (const tool of tools) for (const g of PARTS[name]) if (g !== 'statusline' || tool === 'claude') part[g].add(tool);
    partNote[name][yes ? 'yes' : 'no'] = [...(partNote[name][yes ? 'yes' : 'no'] ?? []), ...tools];
    delete partNote[name].open;
  }
  rl.close();
  console.log('');
}

/** Remember a no, so an update does not ask again, and forget it after a yes. */
function saveChoices() {
  if (!ledger) return;
  for (const name of Object.keys(PARTS)) {
    for (const tool of [...(partNote[name].no ?? []), ...(partNote[name].left ?? [])]) noteChoice(ledger, name, tool, 'no');
    for (const tool of [...(partNote[name].yes ?? []), ...(partNote[name].named ?? [])]) noteChoice(ledger, name, tool, null);
  }
}

/** One line per part for the end of a run. */
function partLines() {
  const lines = [];
  const run = 'npx @kensaurus/skills@latest';
  const flagsOf = (tools) => tools.map((t) => ` --${t}`).join('');
  const what = (name, tools) => (name === 'rules' ? 'The rules' : tools.includes('claude') ? 'The stop check, desktop alerts and status line' : 'The stop check');
  for (const name of Object.keys(PARTS)) {
    const n = partNote[name];
    const remove = `Remove: ${run} ${PART_REMOVE[name]}`;
    if (n.updated) lines.push(`${what(name, n.updated)} from your earlier install ${isDryRun ? 'would be' : 'were'} updated for ${toolText(n.updated)}. ${remove}`);
    if (n.yes && !isDryRun) lines.push(`${what(name, n.yes)}: on for ${toolText(n.yes)}. ${remove}`);
    if (n.left) lines.push(`${what(name, n.left)} from an earlier install are still on for ${toolText(n.left)}. You said no to them, so they were not updated. ${remove}`);
    if (n.open && !isDryRun) lines.push(`Left out, because this run could not ask you. ${PART_TEXT[name](n.open)[0]}\n  Recommended. Add: ${run}${flagsOf(n.open)} --with-${PART_FLAG[name]}`);
    if (n.no || n.before) lines.push(`${what(name, n.no ?? n.before)}: not installed for ${toolText([...(n.no ?? []), ...(n.before ?? [])])}, as you chose. Add: ${run}${flagsOf([...(n.no ?? []), ...(n.before ?? [])])} --with-${PART_FLAG[name]}`);
  }
  return lines;
}

/** Directory names in skills/: the only skills a profile filters or prunes. */
let packSkillDirCache = null;
function packSkillDirNames() {
  if (packSkillDirCache) return packSkillDirCache;
  const dir = resolve(__dir, 'skills');
  packSkillDirCache = new Set(
    existsSync(dir) ? readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory()) : [],
  );
  return packSkillDirCache;
}

/** Skills directories the selected tools read. Cursor's includes
 *  ~/.cursor/skills, where releases before 2.18.0 put the pack. */
function targetSkillDirs() {
  return [
    wantCursor && join(cursorBase, 'skills'),
    wantClaude && join(claudeBase, 'skills'),
    ((wantCursor && !noAgentsMirror) || wantCodex || wantGemini) && join(agentsBase, 'skills'),
    wantAntigravity && antigravitySkillsDir,
  ].filter(Boolean);
}
// No --profile: a first install gets core (ADR-0020). A computer that already
// has a pack skill outside core keeps getting everything, so an update never
// leaves part of an older full install behind. --link is for work on the pack.
let impliedCore = false;
if (!has('profile') && !skillName && !useLink && !has('uninstall')) {
  const profiles = loadProfiles();
  const core = new Set(profileSkillList(profiles?.core));
  const hasMore = targetSkillDirs().some((dir) => existsSync(dir)
    && readdirSync(dir).some((n) => packSkillDirNames().has(n) && !core.has(n)));
  if (core.size && !hasMore) {
    impliedCore = true;
    profileNames = ['core'];
    profileSkills = core;
  }
}

/** True when the profile leaves out what a command runs. A command's main skill
 *  is the first pack skill in bold (**`name`**; validate-skills checks it). A
 *  router (`metadata.router: "true"`, e.g. /test) picks between several, so one
 *  installed skill is enough. A command with no bold skill runs none: keep it. */
function commandOutsideProfile(file) {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const bold = [...stripFrontmatter(text).matchAll(/\*\*`([^`\n]+)`\*\*/g)]
    .map((m) => m[1].trim()).filter((n) => packSkillDirNames().has(n));
  if (!bold.length) return false;
  const isRouter = /^---\n[\s\S]*?^\s+router:\s*"true"\s*$[\s\S]*?^---$/m.test(text);
  return isRouter ? !bold.some((n) => profileSkills.has(n)) : !profileSkills.has(bold[0]);
}

/** --prune: remove the pack's skills/ folders outside the profile from one
 *  skills directory. Names this pack does not ship in skills/ are never touched.
 *  It matches by folder name, so a folder the user edited in place goes too:
 *  each one is copied to <parent>/.kenji-pruned/<stamp>/ first (skip with
 *  --no-backup). That folder is separate from .kenji-backups so --restore,
 *  which replaces whole directories, never restores a partial skills set. */
const PRUNED_DIR = '.kenji-pruned';
const pruneStamp = new Date().toISOString().replace(/[:.]/g, '-');
function pruneOutsideProfile(skillsDest, label) {
  if (!doPrune || !skillsDest || !existsSync(skillsDest)) return;
  const shippedElsewhere = resolve(__dir, 'skills-cursor');
  const backupDir = join(dirname(skillsDest), PRUNED_DIR, pruneStamp, label.toLowerCase());
  let removed = 0;
  for (const name of packSkillDirNames()) {
    if (profileSkills.has(name) || existsSync(join(shippedElsewhere, name))) continue;
    const stale = join(skillsDest, name);
    const st = lstatOrNull(stale);
    if (!st) continue;
    if (!isDryRun) {
      // A link (from --link) is unlinked; what it points to is not this
      // install's to back up or remove.
      if (!st.isSymbolicLink() && !noBackup) {
        mkdirSync(backupDir, { recursive: true });
        cpSync(stale, join(backupDir, name), { recursive: true });
      }
      takeOut(stale);
    }
    removed++;
  }
  const kept = removed && !isDryRun && !noBackup ? ` (copies kept in ${backupDir})` : '';
  console.log(`  ${isDryRun ? '[dry-run] would prune' : '✓ pruned'} ${removed} ${label} skill(s) outside the profile from ${skillsDest}${kept}`);
}
/** --prune, commands half: remove this pack's command files that name only
 *  skills outside the profile. A file the user edited (content differs from
 *  the packaged one) is left alone; removed files are copied aside first. */
function pruneCommandsOutsideProfile(commandsDest, label) {
  if (!doPrune || (onlyGroups && !onlyGroups.has('commands')) || !commandsDest || !existsSync(commandsDest)) return;
  const srcDir = resolve(__dir, 'commands');
  if (!existsSync(srcDir)) return;
  const backupDir = join(dirname(commandsDest), PRUNED_DIR, pruneStamp, `${label.toLowerCase()}-commands`);
  const norm = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  let removed = 0;
  for (const f of readdirSync(srcDir)) {
    const src = join(srcDir, f);
    if (!f.endsWith('.md') || !statSync(src).isFile() || !commandOutsideProfile(src)) continue;
    const stale = join(commandsDest, f);
    if (!existsSync(stale) || norm(stale) !== norm(src)) continue;
    if (!isDryRun) {
      if (!noBackup) {
        mkdirSync(backupDir, { recursive: true });
        cpSync(stale, join(backupDir, f));
      }
      rmSync(stale, { force: true });
      forgetItem(stale);
    }
    removed++;
  }
  console.log(`  ${isDryRun ? '[dry-run] would prune' : '✓ pruned'} ${removed} ${label} command(s) whose main skill is outside the profile`);
}
const managedDests = [...new Set(DIRS.map((d) => d.dest))];

function fileHash(p) {
  const buf = readFileSync(p);
  const data = TEXT_EXT.test(p) ? buf.toString('utf8').replace(/\r\n/g, '\n') : buf;
  return createHash('sha256').update(data).digest('hex');
}

function walkRelFiles(root) {
  const out = [];
  const walk = (rel) => {
    const p = rel ? join(root, rel) : root;
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      for (const name of readdirSync(p).sort()) {
        walk(rel ? `${rel}/${name}` : name);
      }
      return;
    }
    out.push(rel.replace(/\\/g, '/'));
  };
  walk('');
  return out;
}

/** Source tree must be a subset of dest with matching file hashes. Extra dest files are allowed (merge). */
function treesMatch(src, dest) {
  if (!existsSync(dest)) return { ok: false, reason: 'missing destination' };
  const sDir = statSync(src).isDirectory();
  const dDir = statSync(dest).isDirectory();
  if (sDir !== dDir) return { ok: false, reason: 'file/directory type mismatch' };
  if (!sDir) {
    return fileHash(src) === fileHash(dest)
      ? { ok: true }
      : { ok: false, reason: 'content hash mismatch' };
  }
  for (const rel of walkRelFiles(src)) {
    const from = join(src, rel);
    const to = join(dest, rel);
    if (!existsSync(to)) return { ok: false, reason: `missing ${rel}` };
    if (statSync(to).isDirectory()) return { ok: false, reason: `${rel} is a directory at dest` };
    if (fileHash(from) !== fileHash(to)) return { ok: false, reason: `content hash mismatch in ${rel}` };
  }
  return { ok: true };
}

// Command names that are also skills. Claude Code lets the skill win, so the
// command file is skipped there (install and --verify) and pruned if present.
let shadowedCommandCache = null;
const shadowedCommandNames = () => (shadowedCommandCache ??= new Set(
  dualSkillCommandNames().filter((n) => !profileSkills || !packSkillDirNames().has(n) || profileSkills.has(n)),
));

function listInstallItems({ tool = null, renameMdc = false, skipCursorBuiltins = false, skipShadowedCommands = false, skipSkills = false } = {}) {
  const items = [];
  for (const { src, dest } of DIRS) {
    if (skipSkills && dest === 'skills') continue;
    if (dest === 'rules' && !part.rules.has(tool)) continue;
    const srcPath = resolve(__dir, src);
    if (!existsSync(srcPath)) continue;
    for (const item of readdirSync(srcPath)) {
      if (skillName && item !== skillName) continue;
      if (
        skipCursorBuiltins &&
        src === 'skills-cursor' &&
        dest === 'skills' &&
        CURSOR_MANAGED_BUILTIN_SKILLS.has(item) &&
        item !== skillName
      ) {
        continue;
      }
      if (src === 'skills-cursor' && tool === 'claude' && item !== skillName && !useLink && !cursorPortWanted(item)) continue;
      if (dest === 'rules' && tool === 'claude' && CLAUDE_RULES_EXCLUDE.has(item)) continue;
      const itemSrc = join(srcPath, item);
      const isDir = statSync(itemSrc).isDirectory();
      if (profileSkills) {
        if (src === 'skills' && isDir && !profileSkills.has(item)) continue;
        if (dest === 'commands' && !isDir && item.endsWith('.md') && commandOutsideProfile(itemSrc)) continue;
      }
      if (isDir && PROJECT_RULE_BUNDLES.has(item) && (dest === 'rules' || dest === 'commands')) continue;
      if (skipShadowedCommands && dest === 'commands' && !isDir && item.endsWith('.md') && shadowedCommandNames().has(item.slice(0, -3))) continue;
      if (!renameMdc && dest === 'rules' && !isDir && item.endsWith('.md')) continue;
      let outName = item;
      if (renameMdc && dest === 'rules' && !isDir && item.endsWith('.mdc')) {
        outName = item.slice(0, -4) + '.md';
      }
      items.push({ dest, outName, itemSrc, isDir });
    }
  }
  return items;
}

/** Cursor's own twelve skills go to Claude Code only when asked for, or when an
 *  earlier release put them there, so an update never leaves an old copy. */
let cursorPorts = null;
function cursorPortWanted(name) {
  if (has('with-cursor-skills')) return true;
  if (!cursorPorts) {
    const saved = readLedger();
    const dir = join(claudeBase, 'skills');
    const older = !saved && olderInstallBases().includes(resolve(claudeBase));
    cursorPorts = new Set([...CURSOR_MANAGED_BUILTIN_SKILLS].filter((n) => existsSync(join(dir, n)) && (older || saved?.paths[resolve(join(dir, n))])));
  }
  return cursorPorts.has(name);
}

/** What the install puts at one tool, for the messages. */
function countItems(items) {
  const n = (dest) => items.filter((it) => it.dest === dest).length;
  return { skills: n('skills'), commands: n('commands'), agents: n('agents'), rules: n('rules') };
}
const countText = (c) => [[c.skills, 'skill'], [c.commands, 'command'], [c.agents, 'subagent']]
  .filter(([n]) => n).map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`).join(', ');

function recordVerify(src, dest, label) {
  const match = treesMatch(src, dest);
  if (!match.ok) verifyFailures.push(`${label}: ${match.reason}`);
  return match.ok;
}

function dualSkillCommandNames() {
  const skillNames = new Set();
  for (const group of ['skills', 'skills-cursor']) {
    const dir = resolve(__dir, group);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) skillNames.add(name);
  }
  const cmdDir = resolve(__dir, 'commands');
  if (!existsSync(cmdDir)) return [];
  return readdirSync(cmdDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.slice(0, -3))
    .filter((n) => skillNames.has(n))
    .sort();
}

// Cursor ships these skills itself, so a copy in a skills folder it reads would
// show twice. A folder by that name may still be someone else's (another tool
// writes ~/.agents/skills too), so it is copied aside before it goes; a link is
// unlinked and what it points to is left alone.
function removeCursorBuiltinCopies(skillsDir, label) {
  if (skillName || isDryRun || !existsSync(skillsDir)) return;
  for (const name of CURSOR_MANAGED_BUILTIN_SKILLS) {
    const stale = join(skillsDir, name);
    const st = lstatOrNull(stale);
    if (!st) continue;
    if (!st.isSymbolicLink() && !noBackup && foreignFiles(stale, ledger?.paths[resolve(stale)]).length) {
      const backupDir = join(dirname(skillsDir), PRUNED_DIR, pruneStamp, `${label.toLowerCase()}-cursor-builtins`);
      mkdirSync(backupDir, { recursive: true });
      cpSync(stale, join(backupDir, name), { recursive: true });
    }
    takeOut(stale);
  }
}

function assertNoCursorBuiltins(skillsDir) {
  if (!existsSync(skillsDir)) return;
  for (const name of CURSOR_MANAGED_BUILTIN_SKILLS) {
    if (skillName && name === skillName) continue;
    if (existsSync(join(skillsDir, name))) {
      verifyFailures.push(`skills/${name}: Cursor-managed builtin still present (should be absent)`);
    }
  }
}

function verifyTarget(base, opts, label) {
  for (const it of listInstallItems(opts)) {
    recordVerify(it.itemSrc, join(base, it.dest, it.outName), `${label} ${it.dest}/${it.outName}`);
  }
  if (opts.skipCursorBuiltins) assertNoCursorBuiltins(join(base, 'skills'));
}

function failIfUnverified(context) {
  for (const w of verifyWarnings) console.warn(`  [!] ${w}`);
  if (!verifyFailures.length) return;
  console.error(`✗ ${context} failed:`);
  for (const f of verifyFailures) console.error(`  - ${f}`);
  process.exit(1);
}

// ---- hook registration ------------------------------------------------------
// A hook script that matches the package does nothing until the host's config
// points at it, so --verify and the post-install check read that config too.
// A config that is missing or not valid JSON registers nothing: Claude Code
// says such a file "did not load, so nothing in them is in effect, including
// hooks" (https://code.claude.com/docs/en/settings, read 2026-12-21).
// The command is matched exactly, not by MANAGED_GATE: that pattern also
// matches the pre-2.0.0 folder, whose script the installer deletes.
const verifyWarnings = [];
const CURSOR_GATE_COMMAND = `node ${HOOK_DIR}/completion-gate.mjs --host=cursor`;
const claudeHookCommand = (name) => `node "${join(claudeBase, HOOK_DIR, name).replace(/\\/g, '/')}"`;
const CLAUDE_GATE_COMMAND = () => `${claudeHookCommand('completion-gate.mjs')} --host=claude`;
const RERUN_HINT = 'fix it, then run the install again';

function readJsonConfig(path) {
  if (!existsSync(path)) return { error: `${path} is missing` };
  const text = readFileSync(path, 'utf8');
  if (text.charCodeAt(0) === 0xfeff) return { error: `${path} starts with a byte-order mark; save it as UTF-8 without BOM` };
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return { error: `${path} is not valid JSON` };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: `${path} is not a JSON object` };
  return { value };
}

// The completion gate's own entry in ~/.cursor/hooks.json. The copy in
// ~/.claude/settings.json does not count: inside Cursor it runs only when this
// native entry is absent, and then with no loop_limit (ADR-0012).
function checkCursorHookRegistration() {
  const path = join(cursorBase, 'hooks.json');
  const cfg = readJsonConfig(path);
  const fail = (why) => verifyFailures.push(`Cursor completion gate is not registered: ${why}; ${RERUN_HINT}`);
  if (cfg.error) return fail(cfg.error);
  if (cfg.value.version !== 1) return fail(`${path} has version ${JSON.stringify(cfg.value.version)}, Cursor reads version 1`);
  const stop = cfg.value.hooks?.stop;
  if (!Array.isArray(stop) || stop.length === 0) return fail(`${path} has no hooks.stop entries`);
  const ok = stop.some((e) => String(e?.command ?? '').trim() === CURSOR_GATE_COMMAND && (e.type === undefined || e.type === 'command'));
  if (ok) return;
  const stale = stop.map((e) => String(e?.command ?? '')).find((c) => MANAGED_GATE.test(c));
  fail(stale
    ? `${path} runs "${stale}", expected "${CURSOR_GATE_COMMAND}"`
    : `${path} has no "${CURSOR_GATE_COMMAND}" entry in hooks.stop`);
}

// Claude Code nests handlers: hooks.<Event>[] → { hooks: [{ type, command }] }.
function claudeHasCommand(settings, event, command) {
  const groups = settings.hooks?.[event];
  return Array.isArray(groups) && groups.some((g) =>
    Array.isArray(g?.hooks) && g.hooks.some((h) => h?.type === 'command' && String(h.command ?? '').trim() === command));
}

// System-wide policy files (https://code.claude.com/docs/en/managed-settings,
// read 2026-12-21): managed-settings.json, then managed-settings.d/*.json in
// alphabetical order, later values winning. KENJI_CLAUDE_MANAGED_DIR points the
// tests at a sandbox.
function claudeManagedDir() {
  if (process.env.KENJI_CLAUDE_MANAGED_DIR) return process.env.KENJI_CLAUDE_MANAGED_DIR;
  if (process.platform === 'darwin') return '/Library/Application Support/ClaudeCode';
  if (process.platform === 'win32') return 'C:\\Program Files\\ClaudeCode';
  return '/etc/claude-code';
}

function claudeManagedFiles() {
  const dir = claudeManagedDir();
  const files = [join(dir, 'managed-settings.json')];
  const dropIn = join(dir, 'managed-settings.d');
  if (existsSync(dropIn)) {
    for (const f of readdirSync(dropIn).sort()) if (f.endsWith('.json') && !f.startsWith('.')) files.push(join(dropIn, f));
  }
  return files.filter((f) => existsSync(f));
}

function checkClaudeHookRegistration() {
  const path = join(claudeBase, 'settings.json');
  const cfg = readJsonConfig(path);
  if (cfg.error) {
    verifyFailures.push(`Claude Code completion gate is not registered: ${cfg.error}; ${RERUN_HINT}`);
    return;
  }
  const s = cfg.value;
  if (!claudeHasCommand(s, 'Stop', CLAUDE_GATE_COMMAND())) {
    verifyFailures.push(`Claude Code completion gate is not registered: ${path} has no hooks.Stop entry running ${CLAUDE_GATE_COMMAND()}; ${RERUN_HINT}`);
  }
  // The desktop alert is optional (docs/INSTALL.md says how to remove it), so
  // a missing entry is reported, not failed.
  if (!claudeHasCommand(s, 'Notification', claudeHookCommand('notify.mjs'))) {
    verifyWarnings.push(`Claude Code notification hook is not registered in ${path}; desktop alerts are off. Run the install again to turn them back on.`);
  }
  // Registered is not the same as running. These switch hooks off; a project's
  // settings can turn a user-level disableAllHooks back on, so they warn.
  if (s.disableAllHooks === true) {
    verifyWarnings.push(`${path} sets "disableAllHooks": true, so the completion gate runs only in projects whose settings set it to false.`);
  }
  for (const file of claudeManagedFiles()) {
    const managed = readJsonConfig(file).value;
    if (!managed) continue;
    for (const key of ['disableAllHooks', 'allowManagedHooksOnly', 'strictPluginOnlyCustomization']) {
      if (managed[key] && managed[key] !== false) {
        verifyWarnings.push(`Managed policy ${file} sets "${key}", so hooks from ~/.claude/settings.json, including the completion gate, may not run.`);
      }
    }
  }
}

// Same condition as the install: hooks are written unless --only leaves them out.
function checkHookRegistration() {
  if (part.hooks.has('cursor')) checkCursorHookRegistration();
  if (part.hooks.has('claude')) checkClaudeHookRegistration();
  return part.hooks.size > 0;
}

// ---- placement helper (copy or symlink) ------------------------------------
let linkFallbacks = 0;
/** One path of a preview. There are hundreds, so they need --verbose. */
function dryPath(line) { if (has('verbose')) console.log(`  [dry-run] ${line}`); }
function place(src, dest, isDir) {
  if (isDryRun) { dryPath(`${useLink ? 'link' : 'copy'} ${src} → ${dest}`); return; }
  track(dest, 'item', { src });
  keepOriginal(dest);
  const e = ledger?.paths[resolve(dest)];
  if (!lstatOrNull(dest)?.isSymbolicLink() && !(e?.pending && !e.existed)) {
    const goes = new Set(walkRelFiles(src));
    setAside(dest, foreignFiles(dest, e).filter((rel) => useLink || goes.has(rel)));
  }
  if (useLink) {
    rmSync(dest, { recursive: true, force: true });
    try {
      const type = isDir ? (platform() === 'win32' ? 'junction' : 'dir') : 'file';
      symlinkSync(src, dest, type);
    } catch {
      cpSync(src, dest, { recursive: true }); // file symlinks may need privileges on Windows
      linkFallbacks++;
    }
  } else {
    // A link at the destination (an earlier --link install, or a user's
    // junction) is replaced by a copy; what it points to is left alone.
    if (lstatOrNull(dest)?.isSymbolicLink()) rmSync(dest, { force: true });
    // So is a link inside it, or the copy would be written to where it points.
    for (const rel of isDir ? walkRelFiles(src) : []) {
      for (let at = join(dest, rel); at !== dest; at = dirname(at)) {
        if (!lstatOrNull(at)?.isSymbolicLink()) continue;
        if (!e?.links?.some((l) => join(dest, l.rel) === at)) console.log(`  [!] Your link ${at} → ${readlinkSync(at)} was replaced by this pack's files.`);
        rmSync(at, { force: true });
      }
    }
    cpSync(src, dest, { recursive: true });
  }
  settle(dest, Object.fromEntries(lstatOrNull(dest)?.isSymbolicLink() ? [] : walkRelFiles(src).map((rel) => [rel, fileHash(inside(src, rel))])));
  recordVerify(src, dest, dest);
}

// ---- mirror mode: back up, then wipe managed dirs under a target base ------
function backupAndWipe(base, keep = []) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupRoot = join(base, BACKUPS_DIR, stamp);
  const dests = managedDests.filter((dest) => !keep.includes(dest) && existsSync(join(base, dest)));
  if (isDryRun) {
    for (const dest of dests) {
      console.log(`  [dry-run] backup ${join(base, dest)} → ${join(backupRoot, dest)}`);
      console.log(`  [dry-run] wipe   ${join(base, dest)}`);
    }
    return { wiped: dests.length, backupRoot };
  }
  if (!dests.length) return { wiped: 0, backupRoot };
  startLedger();
  if (!noBackup) {
    // Under another name until all of it is there: --restore takes the newest,
    // and half a backup would replace whole folders.
    for (const dest of dests) {
      mkdirSync(backupRoot + PARTIAL, { recursive: true });
      cpSync(join(base, dest), join(backupRoot + PARTIAL, dest), { recursive: true });
    }
    renameDir(backupRoot + PARTIAL, backupRoot);
    // Which of it is this pack's, for a later --restore.
    const cleaned = Object.entries(ledger.cleaned ?? {}).filter(([snap]) => existsSync(snap));
    const ours = dests.flatMap((dest) => itemsIn(ledger, join(base, dest)).map((key) => [`${dest}/${basename(key)}`, { key, entry: { ...ledger.paths[key] } }]));
    ledger.cleaned = Object.fromEntries([...cleaned, [resolve(backupRoot), Object.fromEntries(ours)]]);
    flushLedger();
  }
  for (const dest of dests) {
    const p = join(base, dest);
    const ours = itemsIn(ledger, p);
    rmSync(p, { recursive: true, force: true });
    for (const key of ours) if (!lstatOrNull(key)) forgetItem(key);
  }
  return { wiped: dests.length, backupRoot };
}

// ---- copy / link one target base -------------------------------------------
// renameMdc: Claude Code reads .md rules; .mdc sources are installed as .md.
function installDirs(base, opts = {}) {
  let copiedDirs = 0;
  let copiedFiles = 0;
  const ensured = new Set();
  for (const it of listInstallItems(opts)) {
    const destPath = join(base, it.dest);
    if (!isDryRun && !ensured.has(destPath)) {
      trackParents(destPath);
      mkdirSync(destPath, { recursive: true });
      ensured.add(destPath);
    }
    place(it.itemSrc, join(destPath, it.outName), it.isDir);
    if (it.isDir) copiedDirs++; else copiedFiles++;
  }
  return { copiedDirs, copiedFiles, counts: countItems(listInstallItems(opts)) };
}

// ============================================================================
// Codex CLI + Gemini CLI.
// Both read SKILL.md skills from ~/.agents/skills (Codex's only user scope;
// Gemini's user-tier alias, which wins over ~/.gemini/skills). Each also reads
// one global context file. So we map:
//   skills/            → ~/.agents/skills (one shared copy, installSharedAgentsSkills)
//   rules/ (minus the ones for another tool) → one block in the context file
//   commands-portable/ → per-tool custom prompt/command files
// Subagents are not written: neither tool loads this pack's agent format.
// ============================================================================

// Detect installed tools by their home-dir config footprint.
function detectTools() {
  const found = new Set();
  if (existsSync(cursorBase)) found.add('cursor');
  if (existsSync(claudeBase)) found.add('claude');
  if (existsSync(codexBase)) found.add('codex');
  if (existsSync(geminiBase)) found.add('gemini');
  if (existsSync(join(geminiBase, 'config'))) found.add('antigravity');
  return found;
}

// Rules merged into the global context file. Everything in it is read in every
// session, so what Cursor and Claude Code load only for some files stays out:
// the Next.js + Supabase defaults and the rules for running a plan. So do the
// routing index and the note about Cursor's search tools (ADR-0030).
const RULES_EXCLUDE = new Set(['skill-workflows.mdc', 'senior-engineer.mdc', 'approved-plan-execution.mdc', 'shell-first-search.mdc']);
const RULES_ORDER = ['full-stack-ship-discipline.mdc', 'verification-before-completion.mdc'];

// Strip a leading `--- ... ---` YAML frontmatter block, returning the body.
function stripFrontmatter(text) {
  if (!text.startsWith('---')) return text;
  const end = text.indexOf('\n---', 3);
  if (end === -1) return text;
  const after = text.indexOf('\n', end + 1);
  return text.slice(after + 1).replace(/^\s+/, '');
}

// Parse `description:` out of frontmatter and return { description, body }.
function parseFrontmatter(text) {
  let description = '';
  if (text.startsWith('---')) {
    const end = text.indexOf('\n---', 3);
    if (end !== -1) {
      const m = text.slice(3, end).match(/description:\s*"?(.*?)"?\s*$/m);
      if (m) description = m[1];
    }
  }
  return { description, body: stripFrontmatter(text) };
}

// Concatenate top-level rule files (non-recursive — skips project-starter/ etc.)
// into one deterministic Markdown document. No timestamp → regeneration is
// idempotent, so re-running the installer produces byte-identical output.
function buildMergedRules(toolLabel, loadPath) {
  const rulesDir = resolve(__dir, 'rules');
  for (const name of RULES_ORDER) {
    if (!existsSync(join(rulesDir, name))) {
      throw new Error(`RULES_ORDER names a missing rule: rules/${name} — update the list after a rename`);
    }
  }
  const files = readdirSync(rulesDir)
    .filter((f) => (f.endsWith('.md') || f.endsWith('.mdc'))
      && !RULES_EXCLUDE.has(f)
      && statSync(join(rulesDir, f)).isFile())
    .sort((a, b) => {
      const ia = RULES_ORDER.indexOf(a); const ib = RULES_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
  // No at-sign in this block: Gemini CLI reads "@name" as a file to import.
  const header = `<!-- Generated by kenji — https://github.com/kensaurus/skills
     Applies to: ${toolLabel} — loaded automatically from ${loadPath}.
     An update replaces this block. To remove it, run the kenji installer with: --uninstall --only rules -->\n\n`;
  const body = files
    .map((f) => stripFrontmatter(readFileSync(join(rulesDir, f), 'utf8')).trim())
    .join('\n\n---\n\n');
  return header + body + '\n\n' + RULES_END + '\n';
}

/** What the user wrote under rules that have no end mark (releases before 3.0.0,
 *  or the mark was deleted). The record holds the hash of what was written, so the
 *  text after the part with that hash is theirs. null: no part has it. */
function textUnderRules(now, wrote) {
  const all = now.replace(/\r\n/g, '\n');
  for (const text of new Set([all, all.slice(all.search(/<!-- Generated by (?:cursor-)?kenji/))])) {
    if (sha(`${text}\n`) === wrote) return '';
    for (let at = text.indexOf('\n') + 1; at > 0; at = text.indexOf('\n', at) + 1) {
      const part = text.slice(0, at);
      if (sha(part) === wrote || sha(`${part}${RULES_END}\n`) === wrote) return text.slice(at).replace(/^\n+/, '');
    }
  }
  return null;
}
/** Context files where the user's text could not be told from the old rules. */
const unsureText = new Set();

/** The whole context file: the user's own text first, then the rules. An older
 *  release put the rules in place of the user's text; its copy is in the ledger. */
function contextFileText(spec, rules) {
  const dest = join(spec.base, spec.rulesFile);
  const now = existsSync(dest) ? readFileSync(dest, 'utf8') : '';
  const { ours, whole, own: above } = splitRules(now);
  let own = above;
  if (!own && isGeneratedRules(now)) {
    const original = readLedger()?.paths[resolve(dest)]?.original;
    const before = original != null ? Buffer.from(original, 'base64') : null;
    if (before && !hasRulesBlock(before)) own = before.toString('utf8');
  }
  if (ours && !whole) {
    const under = textUnderRules(now, readLedger()?.paths[resolve(dest)]?.wrote);
    if (under) own = own ? `${own.replace(/\n*$/, '')}\n\n${under}` : under;
    if (under === null) unsureText.add(dest);
  }
  return own ? `${own}\n\n${rules}` : rules;
}

// Load the tool-agnostic portable commands (single source of truth).
function portableCommands() {
  const dir = resolve(__dir, 'commands-portable');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const { description, body } = parseFrontmatter(readFileSync(join(dir, f), 'utf8'));
      return { name: f.replace(/\.md$/, ''), description, body: body.trim() };
    });
}

// Wrap a portable command as a Gemini TOML command. Uses a literal ''' string
// so shell backslashes/quotes pass through verbatim; fails loud if the body
// would collide with the delimiter rather than silently corrupting output.
function toGeminiToml({ name, description, body }) {
  if (body.includes("'''")) {
    throw new Error(`portable command '${name}' contains ''' — cannot wrap as a TOML literal string`);
  }
  const desc = String(description).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `description = "${desc}"\n\nprompt = '''\n${body}\n'''\n`;
}

// Write a single managed file. Idempotent (skips identical content), backs up
// on overwrite unless --no-backup, and honours --dry-run.
// kind 'merged' is a file the user may own too (settings.json, AGENTS.md):
// --uninstall restores what was there. kind 'item' is a file named after one
// of this pack's own (a ported command): --uninstall removes it.
function writeManagedFile(destPath, content, kind = 'merged') {
  if (isDryRun) { dryPath(`write ${destPath}`); return 'dry-run'; }
  trackParents(dirname(destPath));
  mkdirSync(dirname(destPath), { recursive: true });
  track(destPath, kind);
  if (kind === 'item') keepOriginal(destPath);
  const status = !existsSync(destPath) ? 'created'
    : readFileSync(destPath, 'utf8') === content ? 'unchanged' : 'updated';
  // Neither what the last install wrote nor what was there before it: the
  // user's own edits are in it.
  const e = ledger?.paths[resolve(destPath)];
  const cur = status === 'updated' ? readFileSync(destPath) : null;
  const edited = Boolean(cur) && !destPath.endsWith('.json') && Boolean(e?.wrote) && sha(cur) !== e.wrote && !(e.original != null && cur.equals(Buffer.from(e.original, 'base64')));
  if (noBackup && (edited || (cur && unsureText.has(destPath)))) setAside(destPath, ['']);
  if (status === 'updated' && !noBackup) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const bak = `${destPath}.bak-${stamp}`;
    track(bak, 'backup', { backupOf: destPath, edited });
    cpSync(realpathSync(destPath), bak); // the text, not a link to the file that is about to change
  }
  willWrite(destPath, content);
  if (status !== 'unchanged') writeAtomic(destPath, content);
  settle(destPath);
  return status;
}

// Install the opt-in completion gate as a user hook. The hook itself is inert
// unless the active workspace has an unfinished durable closure-state file.
// Existing user hooks are preserved and this managed entry is replaced
// idempotently on upgrades.
// The managed entry now points at HOOK_DIR, so a pre-2.0.0 LEGACY_HOOK_DIR copy
// is orphaned. Remove it only when it holds nothing but the gate script.
function removeLegacyHookDir(base) {
  const legacyDir = join(base, LEGACY_HOOK_DIR);
  if (!existsSync(legacyDir)) return;
  const entries = readdirSync(legacyDir);
  if (entries.some((name) => name !== 'completion-gate.mjs')) return;
  if (isDryRun) {
    console.log(`  [dry-run] remove legacy ${legacyDir}`);
    return;
  }
  rmSync(legacyDir, { recursive: true, force: true });
}

function installCursorCompletionHook() {
  const sourceScript = resolve(__dir, 'hooks', 'completion-gate.mjs');
  const hookDir = join(cursorBase, HOOK_DIR);
  const destScript = join(hookDir, 'completion-gate.mjs');
  const configPath = join(cursorBase, 'hooks.json');
  if (!existsSync(sourceScript)) return 'source-missing';

  if (isDryRun) {
    dryPath(`${sourceScript} → ${destScript}`);
  } else {
    trackParents(hookDir);
    mkdirSync(hookDir, { recursive: true });
    place(sourceScript, destScript, false);
  }

  let config = { version: 1, hooks: {} };
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8'));
    } catch {
      console.warn(`  [!] Skipped completion hook: ${configPath} is not valid JSON.`);
      return 'skipped-invalid-config';
    }
  }

  if (!config || typeof config !== 'object' || Array.isArray(config)) config = {};
  if (!config.hooks || typeof config.hooks !== 'object' || Array.isArray(config.hooks)) {
    config.hooks = {};
  }
  if (!('version' in config)) config.version = 1;

  const existing = Array.isArray(config.hooks.stop) ? config.hooks.stop : [];
  const preserved = existing.filter(
    (entry) => !MANAGED_GATE.test(String(entry?.command ?? '')),
  );
  config.hooks.stop = [
    ...preserved,
    {
      command: CURSOR_GATE_COMMAND,
      timeout: 5,
      loop_limit: 12,
      failClosed: false,
    },
  ];

  const status = writeManagedFile(configPath, JSON.stringify(config, null, 2) + '\n');
  removeLegacyHookDir(cursorBase);
  return status;
}

// Claude Code keeps hooks and the status line in ~/.claude/settings.json.
// One read, every managed entry merged, one write, so at most one backup:
//   hooks       Stop         → completion gate (same script as Cursor; Cursor
//                              loads this file too, so --host=claude lets the
//                              script stand aside when the native entry exists)
//               Notification → desktop alert (notify.mjs)
//   statusline  statusLine   → statusline.mjs, only when none is set or the
//                              one set is ours
//   skills      skillListingBudgetFraction → CLAUDE_SKILL_BUDGET, only when unset
//                              and no --profile is in use
// Managed entries are replaced idempotently on upgrades. User hooks in other
// groups, a user's own status line and a budget the user chose are kept.
function installClaudeSettings() {
  const doHooks = part.hooks.has('claude');
  const doStatusLine = part.statusline.has('claude');
  // A profile's smaller listing fits the default budget, so it is not raised.
  const doBudget = !skillName && !profileSkills && (!onlyGroups || onlyGroups.has('skills'));
  const out = { status: 'skipped', gate: 'skipped', notify: 'skipped', statusLine: 'skipped', budget: 'skipped' };
  if (!doHooks && !doStatusLine && !doBudget) return out;

  const hookDir = join(claudeBase, HOOK_DIR);
  const settingsPath = join(claudeBase, 'settings.json');
  const scripts = [];
  if (doHooks) scripts.push('completion-gate.mjs', 'notify.mjs');
  if (doStatusLine) scripts.push('statusline.mjs');
  for (const name of scripts) {
    const src = resolve(__dir, 'hooks', name);
    if (!existsSync(src)) { out.status = 'source-missing'; return out; }
    const dest = join(hookDir, name);
    if (isDryRun) {
      dryPath(`${src} → ${dest}`);
    } else {
      trackParents(hookDir);
      mkdirSync(hookDir, { recursive: true });
      place(src, dest, false);
    }
  }
  const cmd = claudeHookCommand;

  let settings = {};
  if (existsSync(settingsPath)) {
    try {
      settings = JSON.parse(readFileSync(settingsPath, 'utf8'));
    } catch {
      console.warn(`  [!] Skipped settings.json merge: ${settingsPath} is not valid JSON.`);
      out.status = 'skipped-invalid-config';
      return out;
    }
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) settings = {};

  const withoutManaged = (groups, managed) =>
    (Array.isArray(groups) ? groups : [])
      .map((group) => ({
        ...group,
        hooks: (Array.isArray(group?.hooks) ? group.hooks : []).filter(
          (h) => !managed.test(String(h?.command ?? '')),
        ),
      }))
      .filter((group) => group.hooks.length > 0);

  if (doHooks) {
    if (!settings.hooks || typeof settings.hooks !== 'object' || Array.isArray(settings.hooks)) settings.hooks = {};
    settings.hooks.Stop = [
      ...withoutManaged(settings.hooks.Stop, MANAGED_GATE),
      { hooks: [{ type: 'command', command: CLAUDE_GATE_COMMAND(), timeout: 5 }] },
    ];
    settings.hooks.Notification = [
      ...withoutManaged(settings.hooks.Notification, MANAGED_NOTIFY),
      { matcher: NOTIFY_MATCHER, hooks: [{ type: 'command', command: cmd('notify.mjs'), timeout: 5 }] },
    ];
    out.gate = 'installed';
    out.notify = 'installed';
  }
  if (doStatusLine) {
    const current = settings.statusLine;
    const ours = current && typeof current === 'object' && MANAGED_STATUSLINE.test(String(current.command ?? ''));
    if (!current || ours) {
      settings.statusLine = { type: 'command', command: cmd('statusline.mjs') };
      out.statusLine = 'installed';
    } else {
      out.statusLine = 'kept-user';
    }
  }
  if (doBudget) {
    if (settings.skillListingBudgetFraction === undefined) {
      settings.skillListingBudgetFraction = CLAUDE_SKILL_BUDGET;
      out.budget = 'installed';
    } else {
      out.budget = 'kept-user';
    }
  }
  out.status = writeManagedFile(settingsPath, JSON.stringify(settings, null, 2) + '\n');
  removeLegacyHookDir(claudeBase);
  return out;
}

// Install a context-file tool (Codex / Gemini). `spec` describes its layout.
function installContextTool(spec) {
  const { label, base, rulesFile, rulesLoadPath, commandsDir, commandExt, render, writeCommands = true } = spec;
  // Skills for these tools go to the shared ~/.agents/skills (see
  // installSharedAgentsSkills); this writes the context file and commands.
  const doRules = part.rules.has(spec === CODEX_SPEC ? 'codex' : 'gemini');
  const doCommands = writeCommands && (!onlyGroups || onlyGroups.has('commands')) && !skillName;
  if (!doRules && !doCommands) return;
  console.log(`\n${isDryRun ? '[dry-run] ' : ''}${label} → ${base}`);

  let rulesStatus = 'skipped';
  if (doRules) {
    const text = buildMergedRules(label, rulesLoadPath);
    rulesStatus = writeManagedFile(join(base, rulesFile), contextFileText(spec, text));
    // Codex reads AGENTS.md files up to project_doc_max_bytes in total, 32 KiB
    // by default (learn.chatgpt.com/docs/agent-configuration/agents-md, read
    // 2026-12-21), and a repo's own AGENTS.md shares that budget.
    const cap = Number(process.env.KENJI_CODEX_DOC_MAX_BYTES) || 32 * 1024;
    const size = Buffer.byteLength(text);
    if (spec === CODEX_SPEC && size > cap / 2) {
      console.warn(`  [!] ${rulesFile} is ${size.toLocaleString('en-US')} bytes, over half of Codex's ${cap.toLocaleString('en-US')}-byte limit for all AGENTS.md files together; a long project AGENTS.md may be cut off. Raise project_doc_max_bytes in ~/.codex/config.toml if it is.`);
    }
  }
  let cmdCount = 0;
  if (doCommands) {
    for (const cmd of portableCommands()) {
      writeManagedFile(join(base, commandsDir, `${cmd.name}${commandExt}`), render(cmd), 'item');
      cmdCount++;
    }
  }
  if (!isDryRun) {
    const parts = [];
    if (doRules) parts.push(`${rulesFile} ${rulesStatus}`);
    if (doCommands) parts.push(`${cmdCount} command(s) → ${commandsDir}/`);
    console.log(`  ✓ ${parts.join(', ')}`);
    if (unsureText.has(join(base, rulesFile))) console.log(`  [!] The old rules in ${rulesFile} had no end mark. If you wrote anything below them, it is now only in the copy ${noBackup ? `under ${KEPT_ROOT}` : `${rulesFile}.bak-… beside it`}. Move it back from there.`);
  }
}

function verifyContextTool(spec) {
  const { label, base, rulesFile, rulesLoadPath, commandsDir, commandExt, render, writeCommands = true } = spec;
  const doRules = part.rules.has(spec === CODEX_SPEC ? 'codex' : 'gemini');
  const doCommands = writeCommands && (!onlyGroups || onlyGroups.has('commands')) && !skillName;
  if (doRules) {
    const dest = join(base, rulesFile);
    const expected = buildMergedRules(label, rulesLoadPath);
    if (!existsSync(dest)) verifyFailures.push(`${label} ${rulesFile}: missing destination`);
    else if (!readFileSync(dest, 'utf8').replace(/\r\n/g, '\n').includes(expected.trimEnd())) verifyFailures.push(`${label} ${rulesFile}: content hash mismatch`);
  }
  if (doCommands) {
    for (const cmd of portableCommands()) {
      const dest = join(base, commandsDir, `${cmd.name}${commandExt}`);
      const expected = render(cmd);
      if (!existsSync(dest)) verifyFailures.push(`${label} ${cmd.name}: missing destination`);
      else if (readFileSync(dest, 'utf8') !== expected) verifyFailures.push(`${label} ${cmd.name}: content hash mismatch`);
    }
  }
}

// ---- shared ~/.agents/skills (Cursor, Codex CLI, Gemini CLI) ---------------
// Cursor (Grok Build), Codex and Gemini all read user skills from
// ~/.agents/skills, and other installers (`npx skills add -g -a codex`) write
// there too. One copy serves every tool (ADR-0023). Only the skill folders this
// pack ships are written; other folders, and the folder itself, are left alone.
const agentsSkillsDir = join(agentsBase, 'skills');
const skillsSelected = !onlyGroups || onlyGroups.has('skills');
// Cursor's skills live here unless --no-agents-mirror asks for ~/.cursor/skills.
const cursorMirrorRuns = wantCursor && !noAgentsMirror && skillsSelected;
const wantAgentsSkills = (wantCodex || wantGemini) && skillsSelected && !noAgentsMirror;
const agentsSkillTools = [cursorMirrorRuns && 'Cursor', wantCodex && 'Codex CLI', wantGemini && 'Gemini CLI'].filter(Boolean).join(' + ');

function agentsSkillItems() {
  return listInstallItems({ skipCursorBuiltins: true }).filter((it) => it.dest === 'skills');
}

/** Folder names this pack ships as skills, for a --clean that must not touch
 *  anything else in a shared skills directory. */
function packSkillNames() {
  const names = new Set();
  for (const group of ['skills', 'skills-cursor']) {
    const dir = resolve(__dir, group);
    for (const name of existsSync(dir) ? readdirSync(dir) : []) names.add(name);
  }
  return names;
}

function installSharedAgentsSkills() {
  const items = agentsSkillItems();
  if (skillName && items.length === 0) {
    console.error(`✗ Skill '${skillName}' not found in skills/.`);
    process.exit(1);
  }
  console.log(`\n${isDryRun ? '[dry-run] ' : ''}Skills for ${agentsSkillTools} → ${agentsSkillsDir}`);
  if (!isDryRun) { trackParents(agentsSkillsDir); mkdirSync(agentsSkillsDir, { recursive: true }); }
  for (const it of items) place(it.itemSrc, join(agentsSkillsDir, it.outName), it.isDir);
  pruneRenamedSkills(agentsSkillsDir, 'Agents');
  pruneRetired(agentsSkillsDir, 'skills', 'Agents');
  pruneOutsideProfile(agentsSkillsDir, 'Agents');
  if (cursorMirrorRuns) removeCursorBuiltinCopies(agentsSkillsDir, 'Agents');
  const verbed = isDryRun ? `[dry-run] would ${useLink ? 'link' : 'copy'}` : `✓ ${useLink ? 'linked' : 'copied'}`;
  console.log(`  ${verbed} ${items.length} skill(s); other folders in ${agentsSkillsDir} are left alone`);
  return items.length;
}

// Releases before 2.18.0 also put the pack in ~/.cursor/skills. Cursor and Grok
// Build read that folder and ~/.agents/skills both, so the old copies would show
// twice, and Grok Build's cloud sync moves ~/.cursor/skills away (ADR-0023).
// Each pack folder there is copied aside, then removed; the user's own skills
// are not touched.
function moveCursorSkillsOut() {
  const dir = join(cursorBase, 'skills');
  if (!existsSync(dir)) return;
  // Someone who removed the old duplicates by linking one folder to the other
  // has one folder under two names: moving "out" of it would delete the pack
  // just written and the user's own skills with it.
  if (sameFolder(dir, agentsSkillsDir)) {
    console.log(`  ${dir} and ${agentsSkillsDir} are one folder (a link), so nothing is moved or removed there.`);
    return;
  }
  const backupDir = join(cursorBase, PRUNED_DIR, pruneStamp, 'cursor-skills-moved');
  let moved = 0;
  for (const name of packSkillNames()) {
    if (skillName && name !== skillName) continue;
    const old = join(dir, name);
    const st = lstatOrNull(old);
    if (!st) continue;
    if (sameFolder(old, join(agentsSkillsDir, name))) continue;
    // A --link install left a link (a junction on Windows): remove the link
    // only. Its target, usually a clone of this repo, keeps every file.
    if (!isDryRun) {
      if (!noBackup && !st.isSymbolicLink()) {
        mkdirSync(backupDir, { recursive: true });
        cpSync(old, join(backupDir, name), { recursive: true });
      }
      takeOut(old);
    }
    moved++;
  }
  if (moved) {
    const kept = !isDryRun && !noBackup ? ` (copies kept in ${backupDir})` : '';
    console.log(`  ${isDryRun ? '[dry-run] would move' : '✓ moved'} ${moved} pack skill(s) out of ${dir}: Cursor now reads them from ${agentsSkillsDir}${kept}`);
  }
  // The old mirror also copied the user's own Cursor skills into
  // ~/.agents/skills, so Cursor now sees those twice. A copy goes only when the
  // ledger says this installer created it and the original in ~/.cursor/skills
  // is still there with the same content; nothing that exists once is removed.
  // Codex and Gemini read only ~/.agents/skills, so there the copy is the
  // only one they have: the cleanup runs only when neither is set up here.
  const recorded = readLedger();
  if (!recorded || skillName || !existsSync(agentsSkillsDir)) return;
  const tools = detectTools();
  const otherReaders = wantCodex || wantGemini || tools.has('codex') || tools.has('gemini')
    || (recorded.targets ?? []).some((t) => t === 'codex' || t === 'gemini');
  if (otherReaders) return;
  let dropped = 0;
  for (const name of readdirSync(agentsSkillsDir)) {
    if (packSkillNames().has(name)) continue;
    const copy = join(agentsSkillsDir, name);
    const original = join(dir, name);
    const entry = recorded.paths[resolve(copy)];
    if (!entry || entry.kind !== 'item' || entry.existed || !existsSync(original)) continue;
    if (lstatOrNull(copy)?.isSymbolicLink() || lstatOrNull(original)?.isSymbolicLink() || sameFolder(copy, original)) continue;
    if (!treesMatch(original, copy).ok || !treesMatch(copy, original).ok) continue;
    if (!isDryRun) {
      // Copied aside all the same: if a check above is ever wrong, nothing is lost.
      if (!noBackup) {
        const aside = join(agentsBase, PRUNED_DIR, pruneStamp, 'mirror-copies', name);
        mkdirSync(dirname(aside), { recursive: true });
        cpSync(copy, aside, { recursive: true });
      }
      rmSync(copy, { recursive: true, force: true });
      if (ledger?.paths) delete ledger.paths[resolve(copy)];
      else { ledger = recorded; delete ledger.paths[resolve(copy)]; }
    }
    dropped++;
  }
  if (dropped) console.log(`  ${isDryRun ? '[dry-run] would remove' : '✓ removed'} ${dropped} copy(ies) of your own Cursor skills that the old mirror put in ${agentsSkillsDir}; the originals in ${dir} stay${!isDryRun && !noBackup ? ` (copies kept in ${join(agentsBase, PRUNED_DIR, pruneStamp, 'mirror-copies')})` : ''}`);
}

// Codex CLI removed custom prompts in 0.117.0 (openai/codex#15941), so the
// prompt ports are written and verified only with --codex-prompts. Prompt
// files already in ~/.codex/prompts are never deleted.
const CODEX_SPEC = {
  label: 'Codex CLI (OpenAI)',
  base: codexBase,
  rulesFile: 'AGENTS.md',
  rulesLoadPath: '~/.codex/AGENTS.md',
  commandsDir: 'prompts',
  commandExt: '.md',
  render: (cmd) => (cmd.body.endsWith('\n') ? cmd.body : cmd.body + '\n'),
  writeCommands: has('codex-prompts'),
};
const GEMINI_SPEC = {
  label: 'Gemini CLI',
  base: geminiBase,
  rulesFile: 'GEMINI.md',
  rulesLoadPath: '~/.gemini/GEMINI.md',
  commandsDir: 'commands',
  commandExt: '.toml',
  render: toGeminiToml,
};

if ((wantCodex || wantGemini) && skillsSelected && noAgentsMirror) {
  console.warn(`  [!] --no-agents-mirror: nothing written to ${agentsSkillsDir}, so ${agentsSkillTools} get no kenji skills.`);
}

// ---- uninstall mode --------------------------------------------------------
// Undo what the installer wrote. With an install ledger (2.11.0+) that is
// exact: pack files and folders go, files the user had come back byte for
// byte, and folders the install created go when empty. Without one (installs
// before 2.11.0), it removes what this pack ships by name and strips its
// entries from settings.json and hooks.json. It always shows the plan first.
if (has('uninstall')) {
  const everything = !has('all') && !has('auto') && explicitTargets.length === 0;
  const chosen = everything ? new Set(['cursor', 'claude', 'codex', 'gemini', 'antigravity']) : targets;
  // --only takes out one of the two optional parts and leaves the rest.
  const partOnly = onlyGroups;
  const notParts = [...(partOnly ?? [])].filter((g) => !['rules', 'hooks', 'statusline'].includes(g));
  if (notParts.length || skillName) {
    console.error(`✗ --uninstall --only takes rules, hooks and statusline, not ${skillName ? '--skill' : notParts.join(', ')}. Nothing was changed.`);
    process.exit(1);
  }
  if (!isDryRun) takeLock();
  if (ledgerDamaged()) {
    console.error(`✗ The install record ${LEDGER_PATH} cannot be read, so nothing says which files are yours. Nothing was changed.`);
    console.error('  Run the install again with the same options: it sets that record aside, starts a new one, and keeps a copy of what it replaces. Then run --uninstall.');
    process.exit(1);
  }
  const saved = readLedger();
  const installed = new Set(saved?.targets ?? [...detectTools()]);
  const under = (p, base) => p === base || p.startsWith(base + sep);
  const ownerOf = (p) => {
    if (under(p, antigravitySkillsDir)) return 'antigravity';
    if (under(p, agentsBase)) return 'agents';
    if (under(p, cursorBase)) return 'cursor';
    if (under(p, claudeBase)) return 'claude';
    if (under(p, codexBase)) return 'codex';
    if (under(p, geminiBase)) return 'gemini';
    return null;
  };
  // ~/.agents/skills serves Cursor's mirror, Codex and Gemini: clear it only
  // when every one of those that is installed is being uninstalled.
  const sharedOk = ['cursor', 'codex', 'gemini'].filter((t) => installed.has(t)).every((t) => chosen.has(t));
  const inPart = (at) => {
    if (!partOnly) return true;
    const p = at.replace(/\.bak-[\w-]+$/, ''); // a backup goes with its file
    const rulesFile = [CODEX_SPEC, GEMINI_SPEC].some((x) => p === resolve(join(x.base, x.rulesFile)));
    if (partOnly.has('rules') && (rulesFile || [cursorBase, claudeBase].some((b) => dirname(p) === resolve(join(b, 'rules'))))) return true;
    const scripts = [HOOK_DIR, LEGACY_HOOK_DIR];
    if (scripts.includes(basename(p))) return partOnly.has('hooks') && partOnly.has('statusline');
    if (scripts.includes(basename(dirname(p)))) return partOnly.has(basename(p) === 'statusline.mjs' ? 'statusline' : 'hooks');
    return (partOnly.has('hooks') || partOnly.has('statusline')) && [join(claudeBase, 'settings.json'), join(cursorBase, 'hooks.json')].some((x) => resolve(x) === p);
  };
  const selected = (p) => {
    if (!inPart(resolve(p))) return false;
    const o = ownerOf(p);
    if (o === 'agents') return sharedOk;
    return o ? chosen.has(o) : everything;
  };
  const exists = (p) => { try { lstatSync(p); return true; } catch { return false; } };
  const tilde = (p) => (p.startsWith(HOME) ? '~' + p.slice(HOME.length).replace(/\\/g, '/') : p);
  const jsonOf = (buf) => { try { return JSON.parse(buf.toString('utf8')); } catch { return undefined; } };
  const claudeSettingsPath = join(claudeBase, 'settings.json');
  const cursorHooksPath = join(cursorBase, 'hooks.json');

  // This pack's entries out of a settings.json or hooks.json. `before` is the
  // file as it was before the first install, when known: a key the user had
  // there is never dropped.
  function stripOurs(p, json, before) {
    if (!json || typeof json !== 'object' || Array.isArray(json)) return json;
    const out = structuredClone(json);
    const had = (obj, key) => before && typeof before === 'object' && obj(before) && key in obj(before);
    const prune = (groups, managed, nested) => (Array.isArray(groups) ? groups : [])
      .map((g) => (nested ? { ...g, hooks: (Array.isArray(g?.hooks) ? g.hooks : []).filter((h) => !managed.test(String(h?.command ?? ''))) } : g))
      .filter((g) => (nested ? g.hooks.length > 0 : !managed.test(String(g?.command ?? ''))));
    if (p === claudeSettingsPath) {
      if (out.hooks && typeof out.hooks === 'object' && (!partOnly || partOnly.has('hooks'))) {
        for (const [event, managed] of [['Stop', MANAGED_GATE], ['Notification', MANAGED_NOTIFY]]) {
          if (!(event in out.hooks)) continue;
          out.hooks[event] = prune(out.hooks[event], managed, true);
          if (!out.hooks[event].length && !had((b) => b.hooks, event)) delete out.hooks[event];
        }
        if (!Object.keys(out.hooks).length && !(before && 'hooks' in before)) delete out.hooks;
      }
      if ((!partOnly || partOnly.has('statusline')) && out.statusLine && MANAGED_STATUSLINE.test(String(out.statusLine.command ?? ''))) delete out.statusLine;
      if (!partOnly && out.skillListingBudgetFraction === CLAUDE_SKILL_BUDGET && !(before && 'skillListingBudgetFraction' in before)) delete out.skillListingBudgetFraction;
    }
    if (p === cursorHooksPath && out.hooks && typeof out.hooks === 'object' && (!partOnly || partOnly.has('hooks'))) {
      if ('stop' in out.hooks) {
        out.hooks.stop = prune(out.hooks.stop, MANAGED_GATE, false);
        if (!out.hooks.stop.length && !had((b) => b.hooks, 'stop')) delete out.hooks.stop;
      }
      if (!Object.keys(out.hooks).length && !(before && 'hooks' in before)) delete out.hooks;
      if (Object.keys(out).length === 1 && out.version === 1 && !(before && 'version' in before)) delete out.version;
    }
    return out;
  }
  const isJsonManaged = (p) => p === claudeSettingsPath || p === cursorHooksPath;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // `aside`: what is about to go may hold the user's own text; a copy is kept.
  // 'putback' returns the original kept before the install; 'strip' removes this
  // pack's files from a folder that has others in it.
  /** @type {{ path: string, op: 'remove'|'restore'|'write'|'keep'|'rmdir'|'forget'|'putback'|'strip', bytes?: Buffer|string, why?: string, aside?: string|Buffer, files?: string[] }[]} */
  const plan = [];
  const decided = new Map(); // merged path -> op, so its backups follow it

  function planMerged(p, e) {
    const cur = readFileSync(p);
    const unchanged = Boolean(e.wrote) && sha(cur) === e.wrote;
    const orig = e.original != null ? Buffer.from(e.original, 'base64') : null;
    if (isJsonManaged(p)) {
      // Decided on content, not on `wrote`: an update merges into the file, so
      // what the installer wrote last can hold settings the user added.
      const before = orig ? jsonOf(orig) : undefined;
      const json = jsonOf(cur);
      if (orig?.equals(cur) && before === undefined) return { path: p, op: 'restore', bytes: orig, why: 'as it was before the install' };
      if (json === undefined) return { path: p, op: 'keep', why: 'not valid JSON, so left alone' };
      const clean = stripOurs(p, json, before);
      if (partOnly) {
        if (same(clean, json)) return { path: p, op: 'leave' };
        if (!e.existed && !Object.keys(clean).length) return { path: p, op: 'remove', why: 'only this pack’s entries were in it' };
        return { path: p, op: 'write', part: true, bytes: JSON.stringify(clean, null, 2) + '\n', why: 'only the entries of the part you remove' };
      }
      if (before !== undefined && same(clean, stripOurs(p, before, before))) {
        const target = stripOurs(p, before, undefined);
        return same(target, before)
          ? { path: p, op: 'restore', bytes: orig, why: 'as it was before the install' }
          : { path: p, op: 'write', bytes: JSON.stringify(target, null, 2) + '\n', why: 'as it was, minus entries an older install left' };
      }
      if (!e.existed && clean && typeof clean === 'object' && !Object.keys(clean).length) return { path: p, op: 'remove', why: 'only this pack’s entries were in it' };
      if (same(clean, json)) return { path: p, op: 'keep', why: 'none of this pack’s entries are in it' };
      return { path: p, op: 'write', bytes: JSON.stringify(clean, null, 2) + '\n', why: 'this pack’s entries taken out; you changed the file since the first install' };
    }
    const block = splitRules(cur.toString('utf8'));
    if (block.ours && block.whole && block.own) {
      return orig?.toString('utf8') === block.own
        ? { path: p, op: 'restore', bytes: orig, why: 'as it was before the install' }
        : { path: p, op: 'write', bytes: block.own, why: 'this pack’s rules taken out; your text stays' };
    }
    // An older release's rules file: its text is not known here, so if it differs
    // from today's, whatever was added to it may be the user's.
    if (orig && isGeneratedRules(orig)) return { path: p, op: 'remove', why: 'it held only this pack’s rules', aside: !unchanged ? cur : pureRules(p, orig) ? undefined : orig };
    // The same bytes as before the install: it was stopped before this write.
    if (orig && (unchanged || orig.equals(cur))) return { path: p, op: 'restore', bytes: orig, why: 'as it was before the install' };
    if (unchanged && !e.existed) return { path: p, op: 'remove', why: 'the install created it' };
    if (isGeneratedRules(cur)) {
      const aside = pureRules(p, cur) ? undefined : cur;
      return orig
        ? { path: p, op: 'restore', bytes: orig, why: 'as it was before the install', aside }
        : { path: p, op: 'remove', why: 'it holds this pack’s rules', aside };
    }
    return { path: p, op: 'keep', why: 'you changed it since the install, so check it yourself' };
  }

  /** Is this rules file exactly what this version writes? */
  function pureRules(p, buf) {
    const spec = [CODEX_SPEC, GEMINI_SPEC].find((x) => resolve(join(x.base, x.rulesFile)) === resolve(p));
    return Boolean(spec) && buf.toString('utf8') === buildMergedRules(spec.label, spec.rulesLoadPath);
  }

  /** Everything at `p` is a file this version ships, unchanged. */
  function isShipped(p) {
    const ships = shippedAt(p);
    return ships.size > 0 && walkRelFiles(p).every((rel) => ships.has(rel) && fileHash(join(p, rel)) === fileHash(ships.get(rel)));
  }

  function planItem(p, e) {
    const link = lstatOrNull(p)?.isSymbolicLink();
    const ships = shippedAt(p);
    const isOurs = (rel) => !rel || Boolean(e.files?.[rel]) || ships.has(rel);
    const hasOriginal = Boolean(e.linkTo) || (e.kept && existsSync(e.keepAt));
    if (hasOriginal && !e.older) {
      const foreign = link || !exists(p) ? [] : foreignFiles(p, e);
      return {
        path: p, op: 'putback', why: e.linkTo ? `your link to ${e.linkTo}, as before the install` : 'your own, as before the install',
        // Your later files in a folder of yours go back with it; an edit to a file of this pack's is copied.
        asideFiles: foreign.filter((rel) => e.linkTo || isOurs(rel)),
        carry: e.linkTo ? [] : foreign.filter((rel) => !isOurs(rel)),
        carryLinks: link || !exists(p) ? [] : walkOwn(p).links.filter((rel) => !e.links?.some((l) => l.rel === rel)).map((rel) => ({ rel, to: readlinkSync(join(p, rel)) })),
      };
    }
    if (!exists(p)) return { path: p, op: 'forget' };
    if (e.pending) {
      if (e.existed && !hasOriginal) return { path: p, op: 'keep', why: 'the install stopped before it replaced this' };
      if (!e.existed && !onlyFromPack(p, e)) return { path: p, op: 'keep', why: 'the install stopped while it wrote this, and it is not only this pack’s' };
      if (!e.existed) return { path: p, op: 'remove' };
    }
    const why = !hasOriginal ? undefined : e.linkTo ? `before the install it was a link to ${e.linkTo}`
      : `what was there before stays in ${tilde(e.keepAt)}: found where an older release was installed, so most likely that release’s`;
    if (link) return { path: p, op: 'remove', why };
    const own = walkOwn(p);
    const foreign = foreignFiles(p, e);
    // Without `files` it is not known what an earlier version put there, so a
    // file this version does not ship is copied instead of left. A folder that
    // was there before the install is the exception: it stays, with the rest.
    const known = e.files ? !e.unsure : e.existed;
    // What an older release left there and nobody changed is this pack's too.
    const goes = (rel) => isOurs(rel) || (e.older && hasOriginal && !foreign.includes(rel));
    if (own.links.length || (known && own.files.some((rel) => !goes(rel)))) {
      return { path: p, op: 'strip', files: own.files.filter(goes), asideFiles: foreign.filter(isOurs), why: 'only this pack’s files; the others in this folder stay' };
    }
    return { path: p, op: 'remove', asideFiles: foreign, why };
  }

  if (saved) {
    const keys = Object.keys(saved.paths).sort((a, b) => b.length - a.length || a.localeCompare(b));
    for (const p of keys) {
      const e = saved.paths[p];
      if (e.kind === 'backup') continue;
      if (e.kind === 'dir') { if (e.existed) { if (selected(p)) plan.push({ path: p, op: 'forget' }); } else plan.push({ path: p, op: 'rmdir' }); continue; }
      if (!selected(p)) continue;
      if (e.kind !== 'item' && !exists(p)) { plan.push({ path: p, op: 'forget' }); continue; }
      // A copy the old mirror made of a user's skill, when the two skills
      // folders are one: removing "the copy" would remove the skill itself.
      if (e.kind === 'item' && dirname(p) === resolve(agentsSkillsDir) && !packSkillNames().has(p.slice(dirname(p).length + 1))
        && sameFolder(p, join(cursorBase, 'skills', p.slice(dirname(p).length + 1)))) {
        plan.push({ path: p, op: 'forget' });
        continue;
      }
      // One item under two names, its folder being linked: it is handled once,
      // under the name that holds the user's original, and not at all while an
      // agent that keeps its install still uses it.
      if (e.kind === 'item') {
        const twins = twinsOf(saved, p);
        const stays = twins.find((k) => !selected(k));
        const first = [p, ...twins].sort().sort((a, b) => Number(Boolean(saved.paths[b].kept || saved.paths[b].linkTo)) - Number(Boolean(saved.paths[a].kept || saved.paths[a].linkTo)))[0];
        if (stays || first !== p) { plan.push({ path: p, op: 'forget', handTo: stays }); continue; }
      }
      const step = e.kind === 'item' ? planItem(p, e) : planMerged(p, e);
      plan.push(step);
      decided.set(p, step.op);
    }
    for (const p of keys) {
      const e = saved.paths[p];
      if (e.kind !== 'backup' || !selected(p)) continue;
      if (!exists(p)) { plan.push({ path: p, op: 'forget' }); continue; }
      const op = decided.get(e.backupOf);
      const mayBeEdited = e.edited ?? (() => {
        // Made up to 2.22.0, which did not note it.
        if (jsonOf(readFileSync(p)) !== undefined) return false;
        const was = saved.paths[e.backupOf]?.original;
        return !pureRules(e.backupOf, readFileSync(p)) && !(was != null && readFileSync(p).equals(Buffer.from(was, 'base64')));
      })();
      if (mayBeEdited) { plan.push({ path: p, op: 'keep', why: `it may hold your edits to ${tilde(e.backupOf)}, from before an update replaced it` }); continue; }
      plan.push(op === 'remove' || op === 'putback' || op === 'restore' || op === 'write' && saved.paths[e.backupOf]?.existed === false
        ? { path: p, op: 'remove', why: 'a backup the installer made' }
        : { path: p, op: 'keep', why: `a backup of ${tilde(e.backupOf)}, kept because that file was not restored exactly` });
    }
  } else {
    // No ledger: remove what this pack ships, by name.
    const names = (dir, filter = () => true) => {
      const d = resolve(__dir, dir);
      return existsSync(d) ? readdirSync(d).filter((n) => filter(join(d, n), n)) : [];
    };
    const isFile = (full) => statSync(full).isFile();
    const skills = new Set([...packSkillNames(), ...Object.keys(renamedSkillMap()), ...RETIRED.skills]);
    const commands = new Set([...names('commands', (f, n) => isFile(f) && n.endsWith('.md')), ...Object.keys(RENAMED_COMMANDS).map((n) => n.endsWith('.md') ? n : `${n}.md`), ...RETIRED.commands]);
    const agents = new Set(names('agents', (f, n) => isFile(f) && n.endsWith('.md')));
    const rules = new Set();
    for (const n of [...names('rules', (f) => isFile(f)), ...Object.keys(RENAMED_RULES)]) { rules.add(n); rules.add(n.replace(/\.mdc$/, '.md')); }
    // A name alone does not make it this pack's. What differs from what this
    // version ships is an older release's or the user's own: with a mark of an
    // older release beside it, it goes and a copy is kept; with none, it stays.
    const older = olderInstallBases();
    const add = (p, shipped = isShipped) => {
      if (!exists(p) || !selected(p)) return;
      if (lstatOrNull(p).isSymbolicLink()) {
        // A --link install points into a copy of this pack.
        const at = nativeReal(p);
        if (at && existsSync(join(dirname(dirname(at)), 'bin', 'install.mjs')) && existsSync(join(dirname(dirname(at)), 'profiles.json'))) plan.push({ path: p, op: 'remove' });
        else plan.push({ path: p, op: 'keep', why: 'a link to something that is not this pack' });
      } else if (shipped(p)) plan.push({ path: p, op: 'remove' });
      else if (underAny(resolve(p), older)) plan.push({ path: p, op: 'remove', aside: p });
      else plan.push({ path: p, op: 'keep', why: 'the same name as this pack’s, but not its content' });
    };
    for (const base of [cursorBase, claudeBase]) {
      for (const n of skills) add(join(base, 'skills', n));
      for (const n of commands) add(join(base, 'commands', n));
      for (const n of agents) add(join(base, 'agents', n));
      for (const n of rules) add(join(base, 'rules', n));
      add(join(base, HOOK_DIR));
      add(join(base, LEGACY_HOOK_DIR));
    }
    for (const n of packSkillNames()) { add(join(agentsSkillsDir, n)); add(join(antigravitySkillsDir, n)); }
    for (const p of [claudeSettingsPath, cursorHooksPath]) {
      if (!exists(p) || !selected(p)) continue;
      const json = jsonOf(readFileSync(p));
      const clean = json === undefined ? json : stripOurs(p, json, undefined);
      if (json !== undefined && !same(clean, json)) plan.push({ path: p, op: 'write', bytes: JSON.stringify(clean, null, 2) + '\n', why: 'this pack’s entries taken out' });
    }
    const mcpDest = join(cursorBase, 'mcp.json');
    const mcpTemplate = resolve(__dir, 'mcp', 'mcp.json.template');
    if (!partOnly && exists(mcpDest) && selected(mcpDest) && existsSync(mcpTemplate) && fileHash(mcpDest) === fileHash(mcpTemplate)) plan.push({ path: mcpDest, op: 'remove', why: 'the unedited template' });
    for (const spec of [CODEX_SPEC, GEMINI_SPEC]) {
      const rulesPath = join(spec.base, spec.rulesFile);
      const block = exists(rulesPath) && selected(rulesPath) ? splitRules(readFileSync(rulesPath, 'utf8')) : null;
      if (block?.ours && block.whole && block.own) plan.push({ path: rulesPath, op: 'write', bytes: block.own, why: 'this pack’s rules taken out; your text stays' });
      else if (block && isGeneratedRules(readFileSync(rulesPath))) plan.push({ path: rulesPath, op: 'remove', why: 'it holds this pack’s rules', aside: pureRules(rulesPath, readFileSync(rulesPath)) ? undefined : rulesPath });
      if (!partOnly) for (const cmd of portableCommands()) add(join(spec.base, spec.commandsDir, `${cmd.name}${spec.commandExt}`), (p) => readFileSync(p, 'utf8') === spec.render(cmd));
    }
  }

  const removals = plan.filter((s) => s.op === 'remove' || s.op === 'strip');
  const label = `${partOnly ? `${[...partOnly].join(' and ')}, ` : ''}${everything ? 'every agent' : [...chosen].join(', ')}`;
  const byName = !saved && plan.some((s) => s.op !== 'forget');
  console.log(`kenji uninstall (${label})${byName ? ' — there is no install record (releases before 2.11.0 wrote none), so this goes by file name' : ''}`);
  const verbose = has('verbose');
  const show = (steps, verb) => {
    const list = verbose ? steps : steps.slice(0, 8);
    for (const s of list) console.log(`  ${verb.padEnd(7)} ${tilde(s.path)}${s.why ? `  (${s.why})` : ''}`);
    if (steps.length > list.length) console.log(`  ${''.padEnd(7)} …and ${steps.length - list.length} more (add --verbose to list them)`);
  };
  show(removals, 'remove');
  show(plan.filter((s) => s.op === 'restore' || s.op === 'putback'), 'restore');
  show(plan.filter((s) => s.op === 'write'), 'edit');
  show(plan.filter((s) => s.op === 'keep'), 'keep');
  const emptyDirs = plan.filter((s) => s.op === 'rmdir' && exists(s.path));
  if (emptyDirs.length) console.log(`  Folders the install created are removed too, if they are empty afterwards (${emptyDirs.length}).`);
  const asides = plan.filter((s) => s.aside !== undefined || s.asideFiles?.length);
  if (asides.length) {
    console.log(`  ${asides.length} of these hold text that this pack did not write, so it may be yours. Copies are kept in ${tilde(KEPT_ROOT)}:`);
    for (const s of asides.slice(0, verbose ? undefined : 8)) console.log(`          ${tilde(s.path)}`);
  }
  const work = plan.filter((s) => ['remove', 'strip', 'restore', 'putback', 'write'].includes(s.op));
  if (!work.length) {
    console.log(partOnly ? 'Not installed, so there is nothing to remove.' : 'Nothing of this pack is installed here, so there is nothing to remove.');
    if (!saved) process.exit(0);
  }
  if (isDryRun) { console.log('[dry-run] Nothing changed. Run without --dry-run to apply.'); process.exit(0); }
  if (work.length && !has('yes')) {
    if (!process.stdin.isTTY) {
      console.log('Nothing changed. Run again with --yes to apply this plan.');
      process.exit(0);
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question(`Apply this plan (${work.length} change${work.length === 1 ? '' : 's'})? [y/N] `)).trim().toLowerCase();
    rl.close();
    if (answer !== 'y' && answer !== 'yes') { console.log('Nothing changed.'); process.exit(0); }
  }

  for (const s of plan) {
    if (s.asideFiles?.length) setAside(s.path, s.asideFiles);
    if (s.carry?.length) s.carried = setAside(s.path, s.carry);
    if (s.aside === undefined) continue;
    const to = keptPath(s.path);
    mkdirSync(dirname(to), { recursive: true });
    if (s.aside === s.path) cpSync(realpathSync(s.path), to, { recursive: true, verbatimSymlinks: true });
    else writeFileSync(to, s.aside, { flush: true });
  }
  const done = new Set();
  // Originals go back last: one folder can be in the plan under two linked
  // names, and a removal under the other name would take what was put back.
  const copiesUsed = [];
  for (const s of [...plan.filter((x) => x.op !== 'putback'), ...plan.filter((x) => x.op === 'putback')]) {
    // What a write killed before its rename left beside the file, or beside the
    // file it links to.
    const kind = saved?.paths[s.path]?.kind;
    if (kind && kind !== 'dir') {
      for (const at of new Set([s.path, existsSync(s.path) ? realpathSync(s.path) : s.path])) rmSync(at + TMP_SUFFIX, { force: true });
    }
    const entry = saved?.paths[s.path];
    if (s.handTo && (entry.kept || entry.linkTo)) {
      const { kept, keepAt, links, linkTo, older } = entry;
      if (!saved.paths[s.handTo].kept) Object.assign(saved.paths[s.handTo], { existed: true, kept, keepAt, links, linkTo, older });
    } else if (kind === 'item' && entry.kept && s.op === 'forget') {
      // Its folder became a link to another one after the install, and there
      // the other name's original goes back. This one has no place left.
      console.log(`  ${tilde(s.path)} is now the same folder as another one, so your own copy of it stays in ${tilde(entry.keepAt)}.`);
    } else if (kind === 'item' && entry.keepAt && !(entry.kept && entry.older)) copiesUsed.push(entry.keepAt);
    if (s.op === 'putback') {
      const st = lstatOrNull(s.path);
      if (st) rmSync(s.path, st.isSymbolicLink() ? { force: true } : { recursive: true, force: true });
      mkdirSync(dirname(s.path), { recursive: true });
      if (entry.linkTo) relink(entry.linkTo, s.path);
      else {
        cpSync(entry.keepAt, s.path, { recursive: true });
        for (const l of entry.links ?? []) relink(l.to, join(s.path, l.rel));
        for (const l of s.carryLinks) if (!lstatOrNull(join(s.path, l.rel))) { mkdirSync(dirname(join(s.path, l.rel)), { recursive: true }); relink(l.to, join(s.path, l.rel)); }
        if (s.carried) { cpSync(s.carried, s.path, { recursive: true }); dropKept(s.carried); }
      }
      done.add(s.path);
    } else if (s.op === 'strip') {
      for (const rel of s.files) rmSync(join(s.path, rel), { force: true });
      const dirs = [...new Set(s.files.flatMap((rel) => { const up = []; for (let d = dirname(rel); d !== '.'; d = dirname(d)) up.push(d); return up; }))];
      for (const d of dirs.sort((a, b) => b.length - a.length)) try { rmdirSync(join(s.path, d)); } catch { /* not empty */ }
      done.add(s.path);
    } else if (s.op === 'remove') {
      // One folder can be in the plan twice, under two linked names; the
      // second is already gone.
      const st = lstatOrNull(s.path);
      if (!st) { done.add(s.path); continue; }
      if (st.isSymbolicLink() || !st.isDirectory()) rmSync(s.path, { force: true });
      else rmSync(s.path, { recursive: true, force: true });
      done.add(s.path);
    } else if (s.op === 'restore' || s.op === 'write') {
      writeAtomic(s.path, s.bytes);
      done.add(s.path);
    } else if (s.op === 'forget' || s.op === 'keep') {
      done.add(s.path);
    }
  }
  let removedDirs = 0;
  for (const s of plan.filter((x) => x.op === 'rmdir').sort((a, b) => b.path.length - a.path.length)) {
    if (!exists(s.path)) { done.add(s.path); continue; }
    try {
      if (readdirSync(s.path).length === 0) { rmdirSync(s.path); removedDirs++; done.add(s.path); }
    } catch { /* not empty or in use: keep it */ }
  }

  if (saved) {
    for (const s of plan) if (done.has(s.path) && !s.part) delete saved.paths[s.path];
    if (partOnly) {
      // An update does not bring back what the user took out.
      for (const [name, groups] of Object.entries(PARTS)) {
        if (groups.every((g) => partOnly.has(g))) for (const t of PART_TOOLS[name]) if (chosen.has(t) && installed.has(t)) noteChoice(saved, name, t, 'no');
      }
    } else {
      saved.targets = (saved.targets ?? []).filter((t) => !chosen.has(t));
      clearUnfinished(saved, chosen);
    }
    if (Object.keys(saved.paths).length) writeAtomic(LEDGER_PATH, JSON.stringify(saved, null, 2) + '\n');
    else {
      for (const p of [LEDGER_PATH, LEDGER_PATH + TMP_SUFFIX]) rmSync(p, { force: true });
    }
    // Only now that the ledger no longer needs them: a run stopped before this
    // can start over.
    for (const at of copiesUsed) dropKept(at);
  }
  const restored = plan.filter((s) => s.op === 'restore' || s.op === 'putback').length;
  const edited = plan.filter((s) => s.op === 'write').length;
  const kept = plan.filter((s) => s.op === 'keep').length;
  console.log(`✓ Removed ${removals.length} item(s) and ${removedDirs} empty folder(s); restored ${restored} file(s); edited ${edited}.${kept ? ` Kept ${kept} you changed (listed above).` : ''}`);
  if (partOnly) console.log('The rest of the install stays. An update will not add this part again; --with-rules or --with-extras does.');
  else if (!everything) console.log('Other agents keep their install. Run --uninstall alone to remove it everywhere.');
  process.exit(0);
}

await chooseParts();

if (isVerifyOnly) {
  if (ledgerDamaged()) verifyFailures.push(`the install record ${LEDGER_PATH} cannot be read; run the install again to start a new one`);
  const cut = (readLedger()?.unfinished ?? []).filter((t) => targets.has(t));
  if (cut.length) verifyFailures.push(`the last install (${cut.join(', ')}) did not finish; run the install again to complete it, or --uninstall to undo it`);
  if (wantAgentsSkills && !cursorMirrorRuns) {
    for (const it of agentsSkillItems()) {
      recordVerify(it.itemSrc, join(agentsSkillsDir, it.outName), `Agents ${it.outName}`);
    }
  }
  if (wantCursor) {
    verifyTarget(cursorBase, { tool: 'cursor', skipCursorBuiltins: true, skipSkills: cursorMirrorRuns }, 'Cursor');
    if (cursorMirrorRuns && !sameFolder(join(cursorBase, 'skills'), agentsSkillsDir)) {
      const left = [...packSkillNames()].filter((n) => (!skillName || n === skillName) && existsSync(join(cursorBase, 'skills', n)));
      if (left.length) verifyWarnings.push(`${join(cursorBase, 'skills')} still holds ${left.length} pack skill(s), the layout before 2.18.0 or a --no-agents-mirror install, so Cursor may list them twice. Run the install again without --no-agents-mirror to move them out.`);
    }
    if (!noAgentsMirror && (!onlyGroups || onlyGroups.has('skills'))) {
      const agentsSkillsDest = join(agentsBase, 'skills');
      for (const it of listInstallItems({ skipCursorBuiltins: true })) {
        if (it.dest !== 'skills') continue;
        recordVerify(it.itemSrc, join(agentsSkillsDest, it.outName), `Agents ${it.outName}`);
      }
      assertNoCursorBuiltins(agentsSkillsDest);
    }
    if (part.hooks.has('cursor')) {
      const hookSrc = resolve(__dir, 'hooks', 'completion-gate.mjs');
      const hookDest = join(cursorBase, HOOK_DIR, 'completion-gate.mjs');
      if (existsSync(hookSrc)) recordVerify(hookSrc, hookDest, 'Cursor completion-gate.mjs');
    }
  }
  if (wantClaude) {
    verifyTarget(claudeBase, { tool: 'claude', renameMdc: true, skipShadowedCommands: true }, 'Claude');
    const hookScripts = [];
    if (part.hooks.has('claude')) hookScripts.push('completion-gate.mjs', 'notify.mjs');
    if (part.statusline.has('claude')) hookScripts.push('statusline.mjs');
    for (const name of hookScripts) {
      const hookSrc = resolve(__dir, 'hooks', name);
      const hookDest = join(claudeBase, HOOK_DIR, name);
      if (existsSync(hookSrc)) recordVerify(hookSrc, hookDest, `Claude ${name}`);
    }
  }
  if (wantCodex) {
    verifyContextTool(CODEX_SPEC);
  }
  if (wantGemini) {
    verifyContextTool(GEMINI_SPEC);
  }
  if (wantAntigravity && skillsSelected) {
    for (const it of agentsSkillItems()) {
      recordVerify(it.itemSrc, join(antigravitySkillsDir, it.outName), `Antigravity ${it.outName}`);
    }
  }
  const hooksChecked = checkHookRegistration();
  failIfUnverified('install verify');
  console.log(`✓ install verify passed — every packaged file matches the destination${hooksChecked ? ' and the hooks are registered' : ''}.`);
  if (!onlyGroups) {
    for (const [name, label] of [['rules', 'Rules'], ['extras', 'Stop check, alerts and status line']]) {
      const stale = partNote[name].left ?? [];
      if (stale.length) console.log(`  ${label}: on for ${toolText(stale)} although you said no to them, so not checked. Remove: npx @kensaurus/skills@latest ${PART_REMOVE[name]}`);
      const off = PART_TOOLS[name].filter((t) => targets.has(t) && !stale.includes(t) && !PARTS[name].some((g) => part[g].has(t)));
      if (off.length) console.log(`  ${label}: not installed for ${toolText(off)}, so not checked. They are your choice.`);
    }
  }
  process.exit(0);
}

// --clean empties whole folders. One that is a link belongs to another place
// too (a dotfiles folder, another agent), so that is the user's to decide.
if (isClean) {
  const linked = [wantCursor && cursorBase, wantClaude && claudeBase].filter(Boolean)
    .flatMap((base) => managedDests.filter((d) => !(base === cursorBase && cursorMirrorRuns && d === 'skills') && !(d === 'rules' && !part.rules.has(base === cursorBase ? 'cursor' : 'claude'))).map((d) => join(base, d)))
    .filter((p) => lstatOrNull(p)?.isSymbolicLink());
  if (linked.length) {
    for (const p of linked) console.error(`✗ --clean: ${p} is a link to ${readlinkSync(p)}. Nothing was changed.`);
    console.error('  Run the install without --clean, which updates this pack’s files there, or remove the link first.');
    process.exit(1);
  }
}

const results = [];

// ---- Cursor ----------------------------------------------------------------
if (wantCursor) {
  // --clean wipes the folders this pack fills. With the pack in ~/.agents/skills
  // (ADR-0023), ~/.cursor/skills holds only the user's own skills, so it stays;
  // in ~/.agents/skills only the pack's folders go, each copied aside first.
  const clean = isClean ? backupAndWipe(cursorBase, [cursorMirrorRuns && 'skills', !part.rules.has('cursor') && 'rules'].filter(Boolean)) : null;
  if (isClean && cursorMirrorRuns) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    for (const name of packSkillNames()) {
      if (skillName && name !== skillName) continue;
      const p = join(agentsSkillsDir, name);
      const st = lstatOrNull(p);
      if (!st) continue;
      if (isDryRun) { dryPath(`wipe   ${p}`); continue; }
      startLedger();
      if (!noBackup && !st.isSymbolicLink()) {
        // Outside .kenji-backups on purpose: --restore replaces whole folders
        // from there, and these are only the pack's folders.
        const to = join(agentsBase, PRUNED_DIR, stamp, 'clean-skills', name);
        mkdirSync(dirname(to), { recursive: true });
        cpSync(p, to, { recursive: true });
      }
      takeOut(p);
    }
  }
  const counts = installDirs(cursorBase, { tool: 'cursor', skipCursorBuiltins: true, skipSkills: cursorMirrorRuns });
  if (cursorMirrorRuns) {
    counts.copiedDirs += installSharedAgentsSkills();
    counts.counts.skills = agentsSkillItems().length;
    moveCursorSkillsOut();
  }
  if (!skillName && !isDryRun) {
    const cursorSkills = join(cursorBase, 'skills');
    removeCursorBuiltinCopies(cursorSkills, 'Cursor');
    assertNoCursorBuiltins(cursorSkills);
  }
  pruneRenamedSkills(join(cursorBase, 'skills'), 'Cursor');
  pruneRetired(join(cursorBase, 'skills'), 'skills', 'Cursor');
  pruneOutsideProfile(join(cursorBase, 'skills'), 'Cursor');
  pruneRenamedRules(join(cursorBase, 'rules'), 'Cursor');
  pruneStaleCommands(join(cursorBase, 'commands'), 'Cursor');
  pruneRetired(join(cursorBase, 'commands'), 'commands', 'Cursor');
  pruneCommandsOutsideProfile(join(cursorBase, 'commands'), 'Cursor');
  const hookStatus = part.hooks.has('cursor') ? installCursorCompletionHook() : 'skipped';

  if (skillName && counts.copiedDirs + counts.copiedFiles === 0) {
    console.error(`✗ Skill '${skillName}' not found in skills/ or skills-cursor/.`);
    process.exit(1);
  }

  // MCP config template (only if missing; never overwritten).
  const mcpDest = join(cursorBase, 'mcp.json');
  const mcpTemplate = resolve(__dir, 'mcp', 'mcp.json.template');
  let mcpInstalled = false;
  if (!onlyGroups && existsSync(mcpTemplate) && !existsSync(mcpDest)) {
    if (isDryRun) console.log(`  [dry-run] ${mcpTemplate} → ${mcpDest}`);
    else writeManagedFile(mcpDest, readFileSync(mcpTemplate, 'utf8'));
    mcpInstalled = true;
  }

  results.push({ target: 'Cursor', base: cursorBase, ...counts, clean, mcpInstalled, hookStatus });
}

// ---- Claude Code -----------------------------------------------------------
if (wantClaude) {
  const clean = isClean ? backupAndWipe(claudeBase, part.rules.has('claude') ? [] : ['rules']) : null;
  const counts = installDirs(claudeBase, { tool: 'claude', renameMdc: true, skipShadowedCommands: true });
  pruneRenamedSkills(join(claudeBase, 'skills'), 'Claude');
  pruneRetired(join(claudeBase, 'skills'), 'skills', 'Claude');
  pruneOutsideProfile(join(claudeBase, 'skills'), 'Claude');
  pruneRenamedRules(join(claudeBase, 'rules'), 'Claude', { renameMdc: true });
  pruneStaleCommands(join(claudeBase, 'commands'), 'Claude');
  pruneRetired(join(claudeBase, 'commands'), 'commands', 'Claude');
  pruneCommandsOutsideProfile(join(claudeBase, 'commands'), 'Claude');
  const claudeSettings = installClaudeSettings();
  const hookStatus = claudeSettings.status;

  if (skillName && counts.copiedDirs + counts.copiedFiles === 0) {
    console.error(`✗ Skill '${skillName}' not found in skills/ or skills-cursor/.`);
    process.exit(1);
  }

  if (!isDryRun) {
    // Claude Code lists every model-invocable skill and command as
    // "- name: description" against 1% of the context window at 3 chars/token
    // for current models (30,000 chars on a 1M Opus 5.5 session), shared with
    // built-in skills; over budget the least-used entries drop to name only
    // (client 2.1.280, ADR-0010).
    let listingChars = 0;
    let entries = 0;
    const addEntry = (name, file) => {
      const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
      const end = text.startsWith('---') ? text.indexOf('\n---', 3) : -1;
      if (end === -1) return;
      const front = text.slice(3, end);
      if (/^disable-model-invocation:\s*true\s*$/m.test(front)) return;
      const lines = front.split('\n');
      const s = lines.findIndex((l) => /^description:/.test(l));
      if (s === -1) return;
      const buf = [];
      const head = lines[s].slice('description:'.length).trim();
      if (head && !/^[>|][-+0-9]*$/.test(head)) buf.push(head);
      for (let j = s + 1; j < lines.length && !/^[A-Za-z0-9_-]+:/.test(lines[j]); j++) buf.push(lines[j].trim());
      const desc = buf.join(' ').replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
      listingChars += name.length + 4 + Math.min(desc.length, 1536) + 1;
      entries++;
    };
    const skillsDir = join(claudeBase, 'skills');
    for (const d of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
      const f = join(skillsDir, d, 'SKILL.md');
      if (existsSync(f)) addEntry(d, f);
    }
    const cmdDir = join(claudeBase, 'commands');
    for (const f of existsSync(cmdDir) ? readdirSync(cmdDir) : []) {
      const p = join(cmdDir, f);
      if (f.endsWith('.md') && statSync(p).isFile()) addEntry(f.slice(0, -3), p);
    }
    let budget = 0.01;
    try {
      budget = JSON.parse(readFileSync(join(claudeBase, 'settings.json'), 'utf8')).skillListingBudgetFraction ?? 0.01;
    } catch { /* no settings file yet: the default budget applies */ }
    const budgetChars = Math.round(budget * 1_000_000 * 3);
    // Only a listing that is too long needs the user to do something.
    if (has('verbose') || listingChars > budgetChars) {
      console.log(`  Claude Code skill listing from ~/.claude (all packs): ${entries} entries, ${listingChars.toLocaleString('en-US')} chars.`);
      console.log(`  Budget: skillListingBudgetFraction ${budget} = ${+(budget * 100).toFixed(2)}% of the context window (about ${budgetChars.toLocaleString('en-US')} chars on a 1M session, ${Math.round(budgetChars / 5).toLocaleString('en-US')} on a 200K one), shared with built-in skills;`);
      console.log(`  over budget the least-used skills show by name only.${listingChars > budgetChars ? ' This listing is over budget: raise the fraction in ~/.claude/settings.json or turn off skills you do not use.' : ''}`);
    }
  }

  results.push({ target: 'Claude Code', base: claudeBase, ...counts, clean, mcpInstalled: false, hookStatus, claudeSettings });
}

// ---- Codex CLI (context file; prompt ports only with --codex-prompts) -------
if (wantCodex) {
  installContextTool(CODEX_SPEC);
}

// ---- Gemini CLI (context file + TOML command ports) ------------------------
if (wantGemini) {
  installContextTool(GEMINI_SPEC);
}

// ---- Skills for Codex CLI + Gemini CLI (shared ~/.agents/skills) ------------
if (wantAntigravity && skillsSelected) {
  const items = agentsSkillItems();
  if (skillName && items.length === 0) {
    console.error(`✗ Skill '${skillName}' not found in skills/.`);
    process.exit(1);
  }
  console.log(`\n${isDryRun ? '[dry-run] ' : ''}Skills for Antigravity CLI → ${antigravitySkillsDir}`);
  if (!isDryRun) { trackParents(antigravitySkillsDir); mkdirSync(antigravitySkillsDir, { recursive: true }); }
  for (const it of items) place(it.itemSrc, join(antigravitySkillsDir, it.outName), it.isDir);
  pruneRenamedSkills(antigravitySkillsDir, 'Antigravity');
  pruneRetired(antigravitySkillsDir, 'skills', 'Antigravity');
  pruneOutsideProfile(antigravitySkillsDir, 'Antigravity');
  const verbed = isDryRun ? `[dry-run] would ${useLink ? 'link' : 'copy'}` : `✓ ${useLink ? 'linked' : 'copied'}`;
  console.log(`  ${verbed} ${items.length} skill(s); other folders there are left alone`);
}

if (wantAgentsSkills) {
  if (cursorMirrorRuns) {
    console.log(`\nSkills for ${agentsSkillTools}: one shared copy in ${agentsSkillsDir} (written above).`);
  } else {
    installSharedAgentsSkills();
  }
}

// ---- summary ---------------------------------------------------------------
const mode = `${isClean ? 'mirror' : 'merge'}${useLink ? '+link' : ''}${skillName ? `:skill=${skillName}` : ''}${profileNames ? `:profile=${profileNames.join(',')}` : ''}`;
const verb = useLink ? 'linked' : 'copied';

// The ledger is saved before the check can exit: the files are on disk either
// way, and --uninstall can only remove what the ledger records.
if (!isDryRun) {
  saveChoices();
  finishLedger();
  checkHookRegistration();
  failIfUnverified('post-install verify');
}

if (keptNow.length) {
  const own = keptNow.filter((k) => !k.older).map((k) => k.key);
  if (own.length) console.log(`\n  [!] ${own.length} item(s) of yours had the same name as this pack's and were replaced: ${own.slice(0, 5).map((k) => basename(k)).join(', ')}${own.length > 5 ? ', …' : ''}. Copies are in ${KEPT_ROOT}; --uninstall puts them back.`);
  if (own.length < keptNow.length) console.log(`  What an older release had installed was replaced; ${keptNow.length - own.length} item(s) that differed are kept in ${KEPT_ROOT}.`);
}

if (retiredNow.size) {
  console.log(`\n  ${retiredNow.size} item(s) left this pack, because your agent did the job as well or better without them: ${[...retiredNow].join(', ')}. Ask for the job in plain words instead. Your copies are in ${KEPT_ROOT}.`);
}
if (setAsideNow.length) {
  console.log(`\n  [!] ${setAsideNow.length} item(s) held text this pack did not write, or came from a release that did not record it: ${setAsideNow.slice(0, 5).map((k) => basename(k)).join(', ')}${setAsideNow.length > 5 ? ', …' : ''}. Copies of what was replaced are in ${KEPT_ROOT}.`);
}

if (isDryRun) {
  console.log('\nPreview. Nothing was changed.');
  for (const r of results) {
    const tool = r.target === 'Cursor' ? 'cursor' : 'claude';
    const own = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
    console.log(`\n${r.target} (${mode}) would get:`);
    if (r.clean) console.log(`  first ${own(r.clean.wiped, 'folder')} backed up and emptied (--clean)`);
    if (countText(r.counts)) console.log(`  ${countText(r.counts)}, in ${r.base}${r.target === 'Cursor' && cursorMirrorRuns && r.counts.skills ? ` (the skills in ${agentsSkillsDir})` : ''}.`);
    if (r.counts.skills) console.log(`  Your agent reads one line about each skill in every session, ${descriptionTokens()} in all, and the rest only when it is used.`);
    if (r.counts.rules) console.log(`  ${own(r.counts.rules, 'rule file')} in ${join(r.base, 'rules')}, read in your sessions`);
    const s = r.claudeSettings;
    const edits = [
      part.hooks.has(tool) && (tool === 'claude' ? 'hooks.Stop (stop check) and hooks.Notification (desktop alerts)' : 'hooks.stop (stop check)'),
      s?.statusLine === 'installed' && 'statusLine',
      s?.budget === 'installed' && `skillListingBudgetFraction ${CLAUDE_SKILL_BUDGET}, so every skill keeps its description`,
    ].filter(Boolean);
    if (edits.length) console.log(`  in ${join(r.base, tool === 'claude' ? 'settings.json' : 'hooks.json')}: ${edits.join('; ')}. Your own entries stay.`);
    else console.log(`  no change to ${join(r.base, tool === 'claude' ? 'settings.json' : 'hooks.json')}`);
    if (r.mcpInstalled) console.log(`  a template at ${join(r.base, 'mcp.json')}, because there is none yet`);
  }
  for (const [tool, spec] of [['codex', CODEX_SPEC], ['gemini', GEMINI_SPEC]]) {
    if (part.rules.has(tool)) console.log(`\n${TOOL_NAMES[tool]} would get the rules as a marked block in ${join(spec.base, spec.rulesFile)}. Your own text there stays.`);
  }
  for (const p of unsureText) console.log(`  [!] The old rules in ${p} have no end mark, so text you wrote below them can’t be told apart. The install copies the whole file to ${basename(p)}.bak-<time> first.`);
  const open = Object.keys(PARTS).filter((name) => partNote[name].open);
  if (open.length) {
    console.log('\nYour choice. The install asks you in a terminal; anywhere else it leaves these out:');
    for (const name of open) console.log(`  ${PART_TEXT[name](partNote[name].open).join('\n  ')}\n  Recommended: yes. --with-${PART_FLAG[name]} adds it, --no-${PART_FLAG[name]} leaves it out.\n`);
  }
  const lines = partLines();
  if (lines.length) console.log(`\n${lines.join('\n')}`);
  console.log(`\nRun the same command without --dry-run to install.${has('verbose') ? '' : ' Add --verbose to list every file.'} Take it out again: npx @kensaurus/skills@latest --uninstall`);
} else {
  for (const r of results) {
    if (r.clean && r.clean.backupRoot && !noBackup && r.clean.wiped > 0) {
      console.log(`✓ Backed up previous ${r.base}/{${managedDests.join(',')}} → ${r.clean.backupRoot}`);
    }
    console.log(`\n✓ kenji is installed for ${r.target}: ${countText(r.counts) || 'the parts you named'} ${verb} to ${r.base}${has('verbose') ? ` (${mode})` : ''}`);
    if (r.target === 'Cursor' && cursorMirrorRuns) {
      console.log(`✓ Cursor reads the skills from ${agentsSkillsDir}, the folder Grok Build's Agents Window and Terminal UI share.`);
    }
    if (r.mcpInstalled) console.log(`✓ MCP template written to ${join(r.base, 'mcp.json')} — edit it to add your API keys.`);
    if (r.hookStatus && !r.hookStatus.startsWith('skip') && (!r.claudeSettings || r.claudeSettings.gate === 'installed')) {
      const where = r.target === 'Cursor' ? 'hooks.json' : 'settings.json';
      console.log(`✓ Stop check is in ${join(r.base, where)}. It does nothing until you run /burndown-full; then it sends the agent back to work until its checklist is done, or after three tries with no progress.`);
    }
    if (r.claudeSettings) {
      const s = r.claudeSettings;
      const settingsPath = join(r.base, 'settings.json');
      if (s.notify === 'installed') console.log(`✓ Desktop alerts are on, in ${settingsPath}: one when Claude needs your answer, has waited for you, or finished in the background.`);
      if (s.statusLine === 'installed') console.log('✓ Status line is on, under the chat box: model, folder, branch, context, cost and usage.');
      else if (s.statusLine === 'kept-user') console.log(`  Your own statusLine was kept. Ours is at ${join(r.base, HOOK_DIR, 'statusline.mjs')} if you want to switch.`);
      if (s.budget === 'installed') console.log(`✓ skillListingBudgetFraction set to ${CLAUDE_SKILL_BUDGET} in ${settingsPath} so every skill keeps its description.`);
    }
  }
  const choices = partLines();
  if (choices.length) console.log(`\n${choices.join('\n')}`);
  if (linkFallbacks) console.log(`  (note: ${linkFallbacks} file(s) copied instead of linked — symlinks need elevated rights on this OS)`);
  // Only Cursor shows both a skill and a same-name command; Claude Code lets
  // the skill win, so the installer skips those command files there.
  const dual = wantCursor ? dualSkillCommandNames() : [];
  if (dual.length) {
    console.log(`Note: these names exist as both a skill and a /command (the picker may show two /entries): ${dual.join(', ')}`);
  }
  const targetFlags = [...targets].sort().map((t) => ` --${t}`).join('');
  const extraFlags = (wantCodex && CODEX_SPEC.writeCommands ? ' --codex-prompts' : '')
    + (profileNames ? ` --profile ${profileNames.join(',')}` : '');
  // The version is named: a later release would report every changed file as a
  // mismatch, and a bare name can run an old copy from the npx cache.
  console.log(`To check this install later: npx @kensaurus/skills@${PACK_VERSION} --verify${targetFlags === ' --cursor' ? '' : targetFlags}${extraFlags}`);
  if (wantCursor) console.log('Restart Cursor to activate skills, commands, and agents.');
  if (wantClaude) console.log('Close Claude Code and open it again. It reads the skills when it starts.');
  if (wantCodex) {
    console.log('Codex CLI loads ~/.codex/AGENTS.md and ~/.agents/skills on start; type $ or /skills to pick a skill.');
    // Since 0.176.0 Codex shows the model skill names and locations only
    // (learn.chatgpt.com/docs/build-skills and openai/codex#65812, read
    // 2026-12-21). On this pack's route cases, names alone rank the right skill
    // first 6 times in 16, against 10 with the phrases users type
    // (scripts/eval-routing-offline.mjs). The installer does not edit
    // config.toml; it says how.
    const codexConfig = join(codexBase, 'config.toml');
    const configText = existsSync(codexConfig) ? readFileSync(codexConfig, 'utf8') : '';
    if (!/^\s*omit_skill_descriptions\s*=/m.test(configText)) {
      console.log('Codex CLI 0.176.0+ shows the model skill names only. To let it pick by description, add');
      console.log(`  omit_skill_descriptions = false   under [features] in ${codexConfig}, then restart Codex.`);
    }
  }
  if (wantAntigravity) console.log('Antigravity CLI loads ~/.gemini/config/skills on start; each skill is also a /name command there.');
  if (wantGemini) console.log('Gemini CLI loads ~/.gemini/GEMINI.md and ~/.agents/skills on start; in a running session use /memory reload and /skills reload.');
  if (skillsSelected && !skillName) {
    const ask = [
      (wantCursor || wantClaude || wantAntigravity) && '/kenji orient me in this repo',
      wantCodex && '$kenji orient me in this repo   (Codex CLI)',
      wantGemini && 'use the kenji skill to orient me in this repo   (Gemini CLI)',
    ].filter(Boolean);
    console.log(`\nFirst thing to try: open one of your repos in the agent, and type this in its chat box (not in this terminal):\n  ${ask.join('\n  ')}`);
  }
}
if (impliedCore && skillsSelected && !isVerifyOnly) {
  console.log(`\nThis is the core set: ${profileSkills.size} skills for everyday work. For all ${packSkillDirNames().size}, add --profile all. To see the other sets: --list-profiles`);
} else if (profileSkills && !doPrune && skillsSelected) {
  console.log(`Profile ${profileNames.join(',')}: skills installed earlier that are outside the profile were left in place. Add --prune to remove them.`);
}
