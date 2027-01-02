#!/usr/bin/env node
/**
 * Install smoke test — would have caught the original "files silently skipped" bug.
 *
 * Runs bin/install.mjs against a throwaway HOME and asserts that every group
 * (skills, commands, agents, rules) actually lands, including top-level .md files.
 *
 *   node scripts/test-install.mjs   # exit 0 on pass, 1 on failure
 */
import { execFileSync, execSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readdirSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  statSync,
  cpSync,
  symlinkSync,
  lstatSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Everything runs from a copy of the package taken here. The checks install and
// then compare against the source, so a file someone edits in the working tree
// during the run used to look like a broken install.
const workTree = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = mkdtempSync(join(tmpdir(), "kenji-src-"));
for (const f of ["package.json", "kenji.cmd", ...JSON.parse(readFileSync(join(workTree, "package.json"), "utf8")).files]) {
  cpSync(join(workTree, f), join(repoRoot, f), { recursive: true });
}
const installer = join(repoRoot, "bin", "install.mjs");

/** These tests are about the whole install, so they take the recommended
 *  answers. scripts/test-choices.mjs covers the questions themselves. */
function answered(args) {
  return args.some((a) => a === "--uninstall" || /^--(?:with|no)-(?:rules|extras)$/.test(a)) ? args : [...args, "--yes"];
}
const sandbox = mkdtempSync(join(tmpdir(), "kenji-test-"));
// Windows: a virus scan or indexer can hold a new file for a moment.
const removeTree = (dir) => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

const fail = [];
const expect = (cond, msg) => { if (!cond) fail.push(msg); };
/** The installer itself refused: its own exit code 1 and its own words. A
 *  process that was killed or crashed is not the failure a check asks for. */
const expectRefused = (r, text, msg) => expect(
  r.status === 1 && String(r.stderr).includes(text),
  `${msg} (exit ${r.status}, signal ${r.signal}, expected exit 1 and "${text}"): ${r.stderr}`,
);
const countDir = (p) => (existsSync(p) ? readdirSync(p).length : 0);

try {
  // Run the installer with HOME/USERPROFILE pointed at the sandbox.
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });

  const cur = join(sandbox, ".cursor");

  // Expected source counts from the repo.
  const cursorBuiltinDupes = new Set([
    "babysit", "canvas", "create-hook", "create-rule", "create-skill", "create-subagent",
    "migrate-to-skills", "shell", "split-to-prs", "statusline",
    "update-cli-config", "update-cursor-settings",
  ]);
  const repoGeneralSkills = countDir(join(repoRoot, "skills"));
  const repoCursorExtra = readdirSync(join(repoRoot, "skills-cursor"))
    .filter((name) => !cursorBuiltinDupes.has(name)).length;
  const repoCursorSkills = repoGeneralSkills + repoCursorExtra;
  const repoClaudeSkills = repoGeneralSkills;
  // Per-project command bundles (directories) are excluded from global installs.
  const repoCommands = readdirSync(join(repoRoot, "commands"))
    .filter((f) => !statSync(join(repoRoot, "commands", f)).isDirectory()).length;
  const repoAgents = countDir(join(repoRoot, "agents"));
  // Per-project rule bundles (directories) are excluded from global installs.
  const repoRuleFiles = readdirSync(join(repoRoot, "rules"))
    .filter((f) => !statSync(join(repoRoot, "rules", f)).isDirectory());
  const repoCursorRules = repoRuleFiles.filter((f) => !f.endsWith(".md")).length;
  const repoClaudeRules = repoRuleFiles.length - 1; // not shell-first-search

  // Cursor (Grok Build) reads the pack from ~/.agents/skills, not ~/.cursor/skills (ADR-0023).
  const curSkills = join(sandbox, ".agents", "skills");
  expect(countDir(curSkills) === repoCursorSkills,
    `cursor skills in ~/.agents/skills: expected ${repoCursorSkills}, got ${countDir(curSkills)}`);
  expect(existsSync(join(curSkills, "research")), "missing skills/research");
  expect(!existsSync(join(cur, "skills", "research")), "the pack was also written to ~/.cursor/skills");
  expect(existsSync(join(cur, "commands", "research.md")), "missing commands/research.md");
  expect(!existsSync(join(cur, "skills", "babysit")),
    "Cursor builtin babysit should not be copied into ~/.cursor/skills");
  expect(!existsSync(join(cur, "skills", "create-skill")),
    "Cursor builtin create-skill should not be copied into ~/.cursor/skills");
  expect(countDir(join(cur, "commands")) === repoCommands,
    `commands: expected ${repoCommands}, got ${countDir(join(cur, "commands"))}`);
  expect(countDir(join(cur, "agents")) === repoAgents,
    `agents: expected ${repoAgents}, got ${countDir(join(cur, "agents"))}`);
  expect(countDir(join(cur, "rules")) === repoCursorRules,
    `cursor rules: expected ${repoCursorRules}, got ${countDir(join(cur, "rules"))}`);

  // Top-level .md files must survive (the bug class we are guarding against).
  expect(existsSync(join(cur, "agents", "code-reviewer.md")), "missing agents/code-reviewer.md");
  expect(existsSync(join(cur, "commands", "commit.md")), "missing commands/commit.md");
  expect(existsSync(join(cur, "rules", "senior-engineer.mdc")), "missing rules/senior-engineer.mdc");
  expect(!existsSync(join(cur, "rules", "native-rn-monorepo")),
    "per-project bundle native-rn-monorepo leaked into global rules");
  expect(!existsSync(join(cur, "rules", "project-starter")),
    "per-project bundle project-starter leaked into global rules");
  expect(!existsSync(join(cur, "commands", "native-rn-monorepo")),
    "per-project bundle native-rn-monorepo leaked into global commands");
  expect(!existsSync(join(cur, "rules", "shell-first-search.md")),
    "Claude-only .md rule leaked into Cursor rules");
  expect(existsSync(join(cur, "rules", "shell-first-search.mdc")),
    "Cursor should receive shell-first-search.mdc");
  expect(existsSync(join(cur, "kenji-hooks", "completion-gate.mjs")),
    "missing completion hook script");

  const hooksPath = join(cur, "hooks.json");
  expect(existsSync(hooksPath), "missing Cursor hooks.json");
  const hooksConfig = JSON.parse(readFileSync(hooksPath, "utf8"));
  const stopHooks = hooksConfig.hooks?.stop ?? [];
  expect(stopHooks.some((entry) => entry.command?.includes("completion-gate.mjs")),
    "completion stop hook was not registered");
  expect(stopHooks.some((entry) => entry.command?.includes("completion-gate.mjs --host=cursor")),
    "Cursor completion hook does not declare --host=cursor");

  // Reinstall must preserve unrelated user hooks and replace our entry once.
  stopHooks.unshift({ command: "node user-owned-hook.mjs" });
  writeFileSync(hooksPath, JSON.stringify(hooksConfig, null, 2) + "\n");
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  const reinstalledHooks = JSON.parse(readFileSync(hooksPath, "utf8")).hooks.stop;
  expect(reinstalledHooks.some((entry) => entry.command === "node user-owned-hook.mjs"),
    "installer removed an unrelated user hook");
  expect(
    reinstalledHooks.filter((entry) => entry.command?.includes("completion-gate.mjs")).length === 1,
    "installer duplicated the completion hook",
  );

  // MCP template should be written when none exists.
  expect(existsSync(join(cur, "mcp.json")), "missing mcp.json template");
  const installedMcp = readFileSync(join(cur, "mcp.json"), "utf8");
  // Pin comes from mcp/pinned-versions.json so a bump there cannot silently
  // leave the installed template on an old version.
  const pinnedFirecrawl = JSON.parse(
    readFileSync(join(repoRoot, "mcp", "pinned-versions.json"), "utf8"),
  ).npm["firecrawl-mcp"];
  expect(
    typeof pinnedFirecrawl === "string" && installedMcp.includes(`firecrawl-mcp@${pinnedFirecrawl}`),
    `mcp template missing pinned firecrawl (firecrawl-mcp@${pinnedFirecrawl})`,
  );
  expect(!installedMcp.includes("sequential-thinking"), "essential mcp template still lists sequential-thinking");
  expect(!installedMcp.includes("@playwright/mcp"), "essential mcp template still lists Playwright MCP");

  // --skill should install exactly one skill into a fresh sandbox.
  const sandbox2 = join(sandbox, "single");
  mkdirSync(sandbox2, { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--skill", "audit-ux"], {
    env: { ...process.env, HOME: sandbox2, USERPROFILE: sandbox2 },
    stdio: "pipe",
  });
  expect(existsSync(join(sandbox2, ".agents", "skills", "audit-ux")), "--skill did not install audit-ux");
  expect(countDir(join(sandbox2, ".agents", "skills")) === 1, "--skill installed more than one skill");

  // --- Codex + Gemini: skills in ~/.agents/skills + context file + commands --
  // A fresh sandbox auto-detects nothing, so force both paths with explicit flags.
  const sandbox3 = join(sandbox, "context-tools");
  mkdirSync(sandbox3, { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--codex", "--gemini", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox3, USERPROFILE: sandbox3 },
    stdio: "pipe",
  });

  const codexRules = join(sandbox3, ".codex", "AGENTS.md");
  const geminiRules = join(sandbox3, ".gemini", "GEMINI.md");
  expect(existsSync(codexRules), "missing ~/.codex/AGENTS.md");
  expect(existsSync(geminiRules), "missing ~/.gemini/GEMINI.md");

  const portableNames = readdirSync(join(repoRoot, "commands-portable"))
    .filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""));
  expect(portableNames.length > 0, "commands-portable/ has no .md sources");
  for (const name of portableNames) {
    expect(existsSync(join(sandbox3, ".gemini", "commands", `${name}.toml`)),
      `missing ~/.gemini/commands/${name}.toml`);
  }
  // Codex CLI removed custom prompts in 0.117.0: none are written by default.
  expect(!existsSync(join(sandbox3, ".codex", "prompts")),
    "--codex wrote ~/.codex/prompts without --codex-prompts");

  // Merged rules must include a real rule and exclude the skill-routing index.
  const codexText = readFileSync(codexRules, "utf8");
  expect(codexText.includes("Verification Before Completion"), "AGENTS.md is missing a rule");
  expect(!codexText.includes("Senior Engineer"), "AGENTS.md has the Next.js + Supabase defaults, which are for some repos only");
  expect(!codexText.includes("Skill Routing Index"),
    "AGENTS.md leaked the skill-routing index (should be excluded)");
  expect(!/^---\s*$/m.test(codexText.split("\n").slice(0, 3).join("\n")),
    "AGENTS.md still has raw .mdc frontmatter at the top");

  // Gemini TOML must be well-formed: description line + literal prompt block.
  const geminiToml = readFileSync(join(sandbox3, ".gemini", "commands", `${portableNames[0]}.toml`), "utf8");
  expect(/^description = "/.test(geminiToml), "gemini command missing description line");
  expect(geminiToml.includes("prompt = '''"), "gemini command missing prompt literal block");

  // Idempotency: a second identical run must not spawn .bak backups.
  execFileSync(process.execPath, [installer, "--yes", "--codex", "--gemini", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox3, USERPROFILE: sandbox3 },
    stdio: "pipe",
  });
  const codexBaks = readdirSync(join(sandbox3, ".codex")).filter((n) => n.includes(".bak-"));
  expect(codexBaks.length === 0, `idempotent re-run created backups: ${codexBaks.join(", ")}`);
  const geminiBaks = readdirSync(join(sandbox3, ".gemini")).filter((n) => n.includes(".bak-"));
  expect(geminiBaks.length === 0, `idempotent re-run created Gemini backups: ${geminiBaks.join(", ")}`);

  // Skills land once in the shared user skills dir both tools document
  // (~/.agents/skills), with the same set as the Cursor mirror.
  const runAs = (home, args) => execFileSync(process.execPath, [installer, ...answered(args)], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: "pipe",
  });
  const spawnAs = (home, args) => spawnSync(process.execPath, [installer, ...answered(args)], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: "pipe",
  });
  const sharedSkills = join(sandbox3, ".agents", "skills");
  expect(countDir(sharedSkills) === repoCursorSkills,
    `~/.agents/skills for Codex/Gemini: expected ${repoCursorSkills}, got ${countDir(sharedSkills)}`);
  expect(existsSync(join(sharedSkills, "research", "SKILL.md")), "~/.agents/skills missing research/SKILL.md");
  expect(!existsSync(join(sharedSkills, "babysit")), "Cursor builtin babysit leaked into ~/.agents/skills");
  expect(!existsSync(join(sandbox3, ".gemini", "skills")),
    "--gemini wrote ~/.gemini/skills; ~/.agents/skills (the alias Gemini prefers) is the one copy");
  expect(!codexText.includes("no skills loader"), "AGENTS.md header still claims the tool has no skills loader");

  // --verify covers the shared skills: green after install, red after tampering.
  expect(spawnAs(sandbox3, ["--verify", "--codex", "--gemini"]).status === 0,
    "--verify --codex --gemini failed right after install");
  const tampered = join(sharedSkills, "research", "SKILL.md");
  const original = readFileSync(tampered);
  writeFileSync(tampered, "tampered\n");
  const tamperedVerify = spawnAs(sandbox3, ["--verify", "--codex"]);
  expect(tamperedVerify.status === 1, "--verify --codex passed with a tampered ~/.agents/skills file");
  expect(String(tamperedVerify.stderr).includes("research"), "--verify did not name the tampered skill");
  writeFileSync(tampered, original);

  // A skill another tool or installer put in the shared dir must survive a
  // re-run and a Cursor --clean (the old mirror wiped the whole folder).
  const foreign = join(sharedSkills, "someone-elses-skill");
  mkdirSync(foreign, { recursive: true });
  writeFileSync(join(foreign, "SKILL.md"), "---\nname: someone-elses-skill\ndescription: not ours\n---\n");
  runAs(sandbox3, ["--codex", "--gemini"]);
  expect(existsSync(join(foreign, "SKILL.md")), "re-running --codex --gemini removed a foreign skill from ~/.agents/skills");
  runAs(sandbox3, ["--clean", "--no-backup"]);
  expect(existsSync(join(foreign, "SKILL.md")), "Cursor --clean removed a foreign skill from the shared ~/.agents/skills");
  expect(existsSync(join(sharedSkills, "research", "SKILL.md")), "Cursor --clean left ~/.agents/skills without research");

  // --gemini alone, --dry-run, --only, --skill and --no-agents-mirror.
  const geminiOnly = join(sandbox, "gemini-only");
  mkdirSync(geminiOnly, { recursive: true });
  runAs(geminiOnly, ["--gemini", "--profile", "all"]);
  expect(countDir(join(geminiOnly, ".agents", "skills")) === repoCursorSkills, "--gemini alone did not install skills");
  expect(!existsSync(join(geminiOnly, ".gemini", "skills")), "--gemini alone wrote ~/.gemini/skills");

  const dryHome = join(sandbox, "codex-dry");
  mkdirSync(dryHome, { recursive: true });
  const dryOut = String(runAs(dryHome, ["--codex", "--dry-run"]));
  expect(readdirSync(dryHome).length === 0, `--codex --dry-run wrote files: ${readdirSync(dryHome).join(", ")}`);
  expect(dryOut.includes(join(".agents", "skills")), "--codex --dry-run did not show the ~/.agents/skills plan");

  const rulesOnly = join(sandbox, "codex-rules-only");
  mkdirSync(rulesOnly, { recursive: true });
  runAs(rulesOnly, ["--codex", "--only", "rules"]);
  expect(existsSync(join(rulesOnly, ".codex", "AGENTS.md")), "--codex --only rules did not write AGENTS.md");
  expect(!existsSync(join(rulesOnly, ".agents")), "--codex --only rules wrote skills");

  const oneSkill = join(sandbox, "codex-one-skill");
  mkdirSync(oneSkill, { recursive: true });
  runAs(oneSkill, ["--codex", "--skill", "audit-ux"]);
  expect(countDir(join(oneSkill, ".agents", "skills")) === 1, "--codex --skill audit-ux did not install exactly one skill");
  expect(existsSync(join(oneSkill, ".agents", "skills", "audit-ux", "SKILL.md")), "--codex --skill audit-ux missing SKILL.md");
  expect(!existsSync(join(oneSkill, ".codex", "AGENTS.md")), "--codex --skill also wrote AGENTS.md");
  expect(spawnAs(oneSkill, ["--codex", "--skill", "no-such-skill"]).status === 1,
    "--codex --skill <unknown> did not exit 1");

  const noMirror = join(sandbox, "codex-no-mirror");
  mkdirSync(noMirror, { recursive: true });
  const noMirrorRun = spawnAs(noMirror, ["--codex", "--no-agents-mirror"]);
  expect(noMirrorRun.status === 0, "--codex --no-agents-mirror failed");
  expect(!existsSync(join(noMirror, ".agents")), "--codex --no-agents-mirror still wrote ~/.agents");
  expect(existsSync(join(noMirror, ".codex", "AGENTS.md")), "--codex --no-agents-mirror skipped AGENTS.md");
  expect(String(noMirrorRun.stderr).includes("no kenji skills"), "--codex --no-agents-mirror did not warn");

  // --auto must detect a pre-existing tool dir and install to it.
  const sandbox4 = join(sandbox, "auto");
  mkdirSync(join(sandbox4, ".codex"), { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--auto", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox4, USERPROFILE: sandbox4 },
    stdio: "pipe",
  });
  expect(existsSync(join(sandbox4, ".codex", "AGENTS.md")), "--auto did not install to detected ~/.codex");

  const sandbox5 = join(sandbox, "claude-skills");
  mkdirSync(sandbox5, { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox5, USERPROFILE: sandbox5 },
    stdio: "pipe",
  });
  expect(countDir(join(sandbox5, ".claude", "skills")) === repoClaudeSkills,
    `claude skills: expected ${repoClaudeSkills}, got ${countDir(join(sandbox5, ".claude", "skills"))}`);
  expect(!existsSync(join(sandbox5, ".claude", "skills", "babysit")),
    "Claude Code got Cursor's own skills without --with-cursor-skills");
  expect(existsSync(join(sandbox5, ".claude", "skills", "research")),
    "Claude should receive skills/research");
  expect(!existsSync(join(sandbox5, ".claude", "rules", "shell-first-search.md")),
    "Claude Code got the note about Cursor's search tools");
  const portHome = join(sandbox, "claude-ports");
  mkdirSync(portHome, { recursive: true });
  for (const args of [["--with-cursor-skills"], []]) {
    execFileSync(process.execPath, [installer, "--claude", "--only", "skills", "--profile", "core", ...args], {
      env: { ...process.env, HOME: portHome, USERPROFILE: portHome },
      stdio: "pipe",
    });
    expect(existsSync(join(portHome, ".claude", "skills", "babysit")), `Cursor's skills are missing after: ${args.join(" ") || "an update"}`);
  }
  expect(countDir(join(sandbox5, ".claude", "rules")) === repoClaudeRules,
    `claude rules: expected ${repoClaudeRules}, got ${countDir(join(sandbox5, ".claude", "rules"))}`);
  expect(existsSync(join(sandbox5, ".claude", "kenji-hooks", "completion-gate.mjs")),
    "missing Claude completion hook script");
  const claudeSettingsPath = join(sandbox5, ".claude", "settings.json");
  expect(existsSync(claudeSettingsPath), "missing ~/.claude/settings.json");
  const claudeSettings = JSON.parse(readFileSync(claudeSettingsPath, "utf8"));
  const stopGroups = claudeSettings.hooks?.Stop ?? [];
  const gateEntries = (groups) => groups.flatMap((g) => g.hooks ?? []).filter((h) => h.command?.includes("completion-gate.mjs"));
  expect(gateEntries(stopGroups).length === 1, "Claude Stop hook was not registered once");
  expect(gateEntries(stopGroups)[0].command.endsWith("--host=claude"),
    "Claude completion hook does not declare --host=claude, so Cursor would run it as a second gate");
  stopGroups.unshift({ hooks: [{ type: "command", command: "node user-owned-stop.mjs" }] });
  // Claude Code lets a skill shadow a same-name commands/*.md, so those command
  // copies are not installed, and an older copy is pruned on the next run.
  const skillNames = new Set([
    ...readdirSync(join(repoRoot, "skills")),
    ...readdirSync(join(repoRoot, "skills-cursor")),
  ]);
  const shadowed = readdirSync(join(repoRoot, "commands"))
    .filter((f) => f.endsWith(".md") && skillNames.has(f.slice(0, -3)));
  expect(shadowed.length > 0, "fixture: expected at least one command shadowed by a skill");
  const claudeCommands = join(sandbox5, ".claude", "commands");
  for (const f of shadowed) expect(!existsSync(join(claudeCommands, f)), `Claude received shadowed command ${f}`);
  expect(existsSync(join(claudeCommands, "commit.md")), "Claude missing commands/commit.md");
  expect(countDir(claudeCommands) === repoCommands - shadowed.length,
    `claude commands: expected ${repoCommands - shadowed.length}, got ${countDir(claudeCommands)}`);
  writeFileSync(join(claudeCommands, shadowed[0]), readFileSync(join(repoRoot, "commands", shadowed[0])));
  writeFileSync(join(claudeCommands, "my-own-research.md"), "---\ndescription: mine\n---\n");
  claudeSettings.permissions = { allow: ["Bash(npm test)"] };
  writeFileSync(claudeSettingsPath, JSON.stringify(claudeSettings, null, 2) + "\n");
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox5, USERPROFILE: sandbox5 },
    stdio: "pipe",
  });
  const reinstalled = JSON.parse(readFileSync(claudeSettingsPath, "utf8"));
  expect(reinstalled.permissions?.allow?.[0] === "Bash(npm test)", "installer dropped unrelated settings.json keys");
  expect((reinstalled.hooks.Stop ?? []).some((g) => (g.hooks ?? []).some((h) => h.command === "node user-owned-stop.mjs")),
    "installer removed a user-owned Claude Stop hook");
  expect(gateEntries(reinstalled.hooks.Stop).length === 1, "installer duplicated the Claude completion hook");
  expect(!existsSync(join(claudeCommands, shadowed[0])), `reinstall did not prune the stale shadowed command ${shadowed[0]}`);
  expect(existsSync(join(claudeCommands, "my-own-research.md")), "reinstall removed a user-owned command");

  // Desktop notification hook, status line and skill-listing budget: each
  // registered once, written in the same settings.json pass as the Stop hook.
  const notifyEntries = (groups) => (groups ?? []).flatMap((g) => g.hooks ?? []).filter((h) => /kenji-hooks[\\/]notify\.mjs/.test(h.command ?? ""));
  expect(notifyEntries(reinstalled.hooks.Notification).length === 1, "Claude Notification hook was not registered exactly once");
  expect((reinstalled.hooks.Notification ?? []).some((g) => notifyEntries([g]).length && /idle_prompt/.test(g.matcher ?? "")),
    "Claude Notification hook does not match idle_prompt");
  expect(existsSync(join(sandbox5, ".claude", "kenji-hooks", "notify.mjs")), "missing Claude notify.mjs");
  expect(existsSync(join(sandbox5, ".claude", "kenji-hooks", "statusline.mjs")), "missing Claude statusline.mjs");
  expect(reinstalled.statusLine?.type === "command" && /statusline\.mjs/.test(reinstalled.statusLine.command),
    "installer did not set statusLine to statusline.mjs");
  expect(reinstalled.skillListingBudgetFraction === 0.03,
    `installer did not set skillListingBudgetFraction (got ${reinstalled.skillListingBudgetFraction})`);
  const settingsBackups = readdirSync(join(sandbox5, ".claude")).filter((f) => f.startsWith("settings.json.bak-"));
  expect(settingsBackups.length <= 1, `settings.json was written more than once per run (${settingsBackups.length} backups)`);

  // A user's own status line, budget and Notification hooks survive a run.
  const sandbox7 = join(sandbox, "claude-user-settings");
  mkdirSync(join(sandbox7, ".claude"), { recursive: true });
  writeFileSync(join(sandbox7, ".claude", "settings.json"), JSON.stringify({
    statusLine: { type: "command", command: "my-statusline.sh" },
    skillListingBudgetFraction: 0.05,
    hooks: { Notification: [{ matcher: "idle_prompt", hooks: [{ type: "command", command: "node my-notify.mjs" }] }] },
  }, null, 2));
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox7, USERPROFILE: sandbox7 },
    stdio: "pipe",
  });
  const userKept = JSON.parse(readFileSync(join(sandbox7, ".claude", "settings.json"), "utf8"));
  expect(userKept.statusLine?.command === "my-statusline.sh", "installer replaced the user's statusLine");
  expect(userKept.skillListingBudgetFraction === 0.05, "installer replaced the user's skillListingBudgetFraction");
  expect((userKept.hooks.Notification ?? []).some((g) => (g.hooks ?? []).some((h) => h.command === "node my-notify.mjs")),
    "installer removed a user-owned Notification hook");
  expect(notifyEntries(userKept.hooks.Notification).length === 1, "installer did not add its Notification hook beside the user's");

  // --only without hooks/statusline leaves hooks and statusLine alone; the
  // budget rides with the skills group because that is what fills the listing.
  const sandbox8 = join(sandbox, "claude-no-hooks");
  mkdirSync(sandbox8, { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all", "--only", "skills,commands,agents,rules"], {
    env: { ...process.env, HOME: sandbox8, USERPROFILE: sandbox8 },
    stdio: "pipe",
  });
  const noHooks = JSON.parse(readFileSync(join(sandbox8, ".claude", "settings.json"), "utf8"));
  expect(!noHooks.hooks && !noHooks.statusLine, "--only without hooks/statusline still wrote hooks or statusLine");
  expect(noHooks.skillListingBudgetFraction === 0.03, "--only skills did not set skillListingBudgetFraction");
  expect(!existsSync(join(sandbox8, ".claude", "kenji-hooks", "notify.mjs")), "--only without hooks copied notify.mjs");
  expect(!existsSync(join(sandbox8, ".claude", "kenji-hooks", "statusline.mjs")), "--only without statusline copied statusline.mjs");

  // Upgrading a pre-2.0.0 (cursor-kenji) install: the legacy managed entries are
  // replaced, user hooks and settings survive, and the orphaned folders go.
  const sandbox6 = join(sandbox, "legacy-upgrade");
  const legacyGate = "completion-gate.mjs";
  for (const tool of [".claude", ".cursor"]) {
    mkdirSync(join(sandbox6, tool, "cursor-kenji-hooks"), { recursive: true });
    writeFileSync(join(sandbox6, tool, "cursor-kenji-hooks", legacyGate), "// legacy copy\n");
  }
  const legacyClaudeCmd = `node "${join(sandbox6, ".claude", "cursor-kenji-hooks", legacyGate).replace(/\\/g, "/")}" --host=claude`;
  writeFileSync(join(sandbox6, ".claude", "settings.json"), JSON.stringify({
    env: { KEEP_ME: "1" },
    hooks: { Stop: [
      { hooks: [{ type: "command", command: "node user-owned-stop.mjs" }] },
      { hooks: [{ type: "command", command: legacyClaudeCmd, timeout: 5 }] },
    ] },
  }, null, 2));
  writeFileSync(join(sandbox6, ".cursor", "hooks.json"), JSON.stringify({
    version: 1,
    hooks: { stop: [
      { command: "node user-owned-cursor-stop.mjs" },
      { command: "node cursor-kenji-hooks/completion-gate.mjs --host=cursor", timeout: 5 },
    ] },
  }, null, 2));
  for (const args of [[], ["--claude"]]) {
    execFileSync(process.execPath, [installer, ...answered(args)], {
      env: { ...process.env, HOME: sandbox6, USERPROFILE: sandbox6 },
      stdio: "pipe",
    });
  }
  const upClaude = JSON.parse(readFileSync(join(sandbox6, ".claude", "settings.json"), "utf8"));
  const upClaudeGates = gateEntries(upClaude.hooks.Stop ?? []);
  expect(upClaudeGates.length === 1 && upClaudeGates[0].command.includes("/kenji-hooks/"),
    `legacy Claude gate not migrated to kenji-hooks: ${JSON.stringify(upClaudeGates)}`);
  expect(upClaude.env?.KEEP_ME === "1", "legacy upgrade dropped Claude env");
  expect((upClaude.hooks.Stop ?? []).some((g) => (g.hooks ?? []).some((h) => h.command === "node user-owned-stop.mjs")),
    "legacy upgrade removed a user-owned Claude Stop hook");
  const upCursorStop = JSON.parse(readFileSync(join(sandbox6, ".cursor", "hooks.json"), "utf8")).hooks.stop ?? [];
  const upCursorGates = upCursorStop.filter((e) => String(e.command).includes("completion-gate.mjs"));
  expect(upCursorGates.length === 1 && upCursorGates[0].command === "node kenji-hooks/completion-gate.mjs --host=cursor",
    `legacy Cursor gate not migrated to kenji-hooks: ${JSON.stringify(upCursorGates)}`);
  expect(upCursorStop.some((e) => e.command === "node user-owned-cursor-stop.mjs"), "legacy upgrade removed a user-owned Cursor stop hook");
  for (const tool of [".claude", ".cursor"]) {
    expect(!existsSync(join(sandbox6, tool, "cursor-kenji-hooks")), `legacy ${tool}/cursor-kenji-hooks was not removed`);
    expect(existsSync(join(sandbox6, tool, "kenji-hooks", legacyGate)), `missing ${tool}/kenji-hooks/${legacyGate}`);
  }

  // --verify checks that the hooks are registered, not only that the scripts
  // match: a missing or emptied hooks.json / settings.json used to pass.
  const regHome = join(sandbox, "hook-registration");
  const regManaged = join(regHome, "managed-policy");
  mkdirSync(regManaged, { recursive: true });
  const regRun = (args) => spawnSync(process.execPath, [installer, ...answered(args)], {
    env: { ...process.env, HOME: regHome, USERPROFILE: regHome, KENJI_CLAUDE_MANAGED_DIR: regManaged },
    stdio: "pipe",
  });
  const regFlags = ["--cursor", "--claude", "--profile", "core"];
  expect(regRun(regFlags).status === 0, "hook-registration fixture install failed");
  const regCursorPath = join(regHome, ".cursor", "hooks.json");
  const regClaudePath = join(regHome, ".claude", "settings.json");
  const regCursorGood = readFileSync(regCursorPath, "utf8");
  const regClaudeGood = readFileSync(regClaudePath, "utf8");
  const regReset = () => {
    writeFileSync(regCursorPath, regCursorGood);
    writeFileSync(regClaudePath, regClaudeGood);
    rmSync(regManaged, { recursive: true, force: true });
    mkdirSync(regManaged, { recursive: true });
  };
  const regVerify = (args = regFlags) => regRun(["--verify", ...args]);
  const good = regVerify();
  expect(good.status === 0, `--verify failed on a fresh install: ${good.stderr}`);
  expect(String(good.stdout).includes("hooks are registered"), "--verify success line does not say the hooks are registered");

  const claudeGood = JSON.parse(regClaudeGood);
  const cursorGood = JSON.parse(regCursorGood);
  const brokenCursor = [
    ["missing", null],
    ["empty object", "{}"],
    ["invalid JSON", "{ \"version\": 1, "],
    ["byte-order mark", "\uFEFF" + regCursorGood],
    ["version 2", JSON.stringify({ ...cursorGood, version: 2 })],
    ["empty stop", JSON.stringify({ version: 1, hooks: { stop: [] } })],
    ["only a user stop hook", JSON.stringify({ version: 1, hooks: { stop: [{ command: "node mine.mjs" }] } })],
    ["legacy folder", JSON.stringify({ version: 1, hooks: { stop: [{ command: "node cursor-kenji-hooks/completion-gate.mjs --host=cursor" }] } })],
    ["prompt type", JSON.stringify({ version: 1, hooks: { stop: [{ type: "prompt", command: "node kenji-hooks/completion-gate.mjs --host=cursor" }] } })],
  ];
  for (const [label, text] of brokenCursor) {
    regReset();
    if (text === null) rmSync(regCursorPath); else writeFileSync(regCursorPath, text);
    const r = regVerify();
    expect(r.status === 1, `--verify passed with a Cursor hooks.json that is ${label}`);
    expect(String(r.stderr).includes("Cursor completion gate is not registered"), `--verify did not name the Cursor gate (${label})`);
    // The Claude-config copy does not stand in for the native Cursor entry.
    expect(regVerify(["--claude", "--profile", "core"]).status === 0, `--verify --claude failed on a Cursor-only problem (${label})`);
  }

  const gateCmd = (s) => (s.hooks.Stop ?? []).flatMap((g) => g.hooks ?? []).find((h) => String(h.command).includes("completion-gate.mjs")).command;
  const brokenClaude = [
    ["missing", null, "completion gate"],
    ["empty object", "{}", "completion gate"],
    ["invalid JSON", "{ \"hooks\": ", "completion gate"],
    ["no Stop hooks", JSON.stringify({ ...claudeGood, hooks: { ...claudeGood.hooks, Stop: [] } }), "completion gate"],
    ["gate in another folder", JSON.stringify({ ...claudeGood, hooks: { ...claudeGood.hooks, Stop: [
      { hooks: [{ type: "command", command: gateCmd(claudeGood).replace("/kenji-hooks/", "/cursor-kenji-hooks/") }] },
    ] } }), "completion gate"],
  ];
  for (const [label, text, what] of brokenClaude) {
    regReset();
    if (text === null) rmSync(regClaudePath); else writeFileSync(regClaudePath, text);
    const r = regVerify();
    expect(r.status === 1, `--verify passed with a Claude settings.json that is ${label}`);
    expect(String(r.stderr).includes(`Claude Code ${what} is not registered`), `--verify did not name the Claude ${what} (${label}): ${r.stderr}`);
  }

  // The desktop alert is optional (INSTALL.md says how to remove it): a
  // missing Notification entry warns and passes.
  regReset();
  writeFileSync(regClaudePath, JSON.stringify({ ...claudeGood, hooks: { ...claudeGood.hooks, Notification: [] } }));
  const noNotify = regVerify();
  expect(noNotify.status === 0, `--verify failed with only the notification hook removed: ${noNotify.stderr}`);
  expect(String(noNotify.stderr).includes("notification hook is not registered"), "--verify did not warn that the notification hook is gone");

  // The user's own hooks beside ours still pass.
  regReset();
  writeFileSync(regClaudePath, JSON.stringify({ ...claudeGood, hooks: { ...claudeGood.hooks,
    Stop: [{ hooks: [{ type: "command", command: "node my-stop.mjs" }] }, ...claudeGood.hooks.Stop] } }));
  writeFileSync(regCursorPath, JSON.stringify({ ...cursorGood, hooks: { ...cursorGood.hooks,
    stop: [{ command: "node my-cursor-stop.mjs" }, ...cursorGood.hooks.stop] } }));
  expect(regVerify().status === 0, "--verify failed with the user's own stop hooks beside ours");

  // Registered but switched off: a warning that names the file, not a failure.
  regReset();
  writeFileSync(regClaudePath, JSON.stringify({ ...claudeGood, disableAllHooks: true }));
  mkdirSync(join(regManaged, "managed-settings.d"), { recursive: true });
  writeFileSync(join(regManaged, "managed-settings.d", "10-hooks.json"), JSON.stringify({ allowManagedHooksOnly: true }));
  const off = regVerify();
  expect(off.status === 0, `--verify failed when hooks are registered but disabled: ${off.stderr}`);
  expect(String(off.stderr).includes("disableAllHooks"), "--verify did not warn about disableAllHooks");
  expect(String(off.stderr).includes("allowManagedHooksOnly") && String(off.stderr).includes("10-hooks.json"),
    "--verify did not warn about a managed allowManagedHooksOnly drop-in");

  // --only without hooks does not ask for a registration it never wrote.
  regReset();
  rmSync(regCursorPath);
  rmSync(regClaudePath);
  expect(regVerify([...regFlags, "--only", "skills"]).status === 0, "--verify --only skills asked for hook registration");

  // Install with a settings.json that is not JSON fails instead of reporting success.
  regReset();
  writeFileSync(regClaudePath, "{ not json");
  const badInstall = regRun(regFlags);
  expect(badInstall.status === 1, "install passed although settings.json is not valid JSON and the gate was not registered");
  expect(String(badInstall.stderr).includes("settings.json is not valid JSON"), "failed install did not name settings.json");
  expect(readFileSync(regClaudePath, "utf8") === "{ not json", "install rewrote a settings.json it could not parse");
  regReset();
  writeFileSync(regCursorPath, "{ not json");
  const badCursor = regRun(regFlags);
  expect(badCursor.status === 1 && String(badCursor.stderr).includes("Cursor completion gate is not registered"),
    `install passed although hooks.json is not valid JSON: ${badCursor.stderr}`);
  expect(readFileSync(regCursorPath, "utf8") === "{ not json", "install rewrote a hooks.json it could not parse");

  // A failed install still records what it wrote, so fixing the file,
  // installing again and uninstalling leaves the home as it was.
  const ledgerHome = join(sandbox, "ledger-after-failure");
  mkdirSync(join(ledgerHome, ".claude"), { recursive: true });
  writeFileSync(join(ledgerHome, ".claude", "settings.json"), "{ not json");
  const ledgerRun = (args) => spawnSync(process.execPath, [installer, ...answered(args)], {
    env: { ...process.env, HOME: ledgerHome, USERPROFILE: ledgerHome, KENJI_CLAUDE_MANAGED_DIR: regManaged },
    stdio: "pipe",
  });
  expectRefused(ledgerRun(["--claude", "--profile", "core"]), "settings.json is not valid JSON", "fixture: install with invalid settings.json did not fail as expected");
  expect(existsSync(join(ledgerHome, ".kenji", "install-ledger.json")), "a failed install wrote files but no install ledger");
  const fixedSettings = JSON.stringify({ theme: "dark" }, null, 2) + "\n";
  writeFileSync(join(ledgerHome, ".claude", "settings.json"), fixedSettings);
  expect(ledgerRun(["--claude", "--profile", "core"]).status === 0, "install after fixing settings.json failed");
  const unRun = ledgerRun(["--uninstall", "--claude", "--yes"]);
  expect(unRun.status === 0, `uninstall after a failed then fixed install failed: ${unRun.stderr}`);
  const left = [];
  const walkLeft = (dir, rel = "") => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { left.push(`${r}/`); walkLeft(join(dir, e.name), r); } else left.push(r);
    }
  };
  walkLeft(ledgerHome);
  expect(JSON.stringify(left) === JSON.stringify([".claude/", ".claude/settings.json"]),
    `uninstall after a failed install left: ${left.join(", ")}`);
  expect(readFileSync(join(ledgerHome, ".claude", "settings.json"), "utf8") === fixedSettings,
    "uninstall did not put back the settings.json the user had fixed");

  // An install killed at any point (closed terminal, power cut) must leave a
  // ledger that says which files are the pack's: --verify names the unfinished
  // run, --uninstall puts the home back as it was, and running the install
  // again completes it. A preload kills the installer at one exact write.
  const killShim = join(sandbox, "kill-shim.cjs");
  writeFileSync(killShim, [
    'const fs = require("node:fs");',
    'const path = require("node:path");',
    'const { syncBuiltinESMExports } = require("node:module");',
    'const [when, target] = process.env.KENJI_TEST_KILL.split("|"); // before | half | after',
    'const die = () => { fs.writeSync(2, "kill-shim fired\\n"); process.kill(process.pid, "SIGKILL"); for (;;); };',
    'for (const [name, destArg] of [["cpSync", 1], ["renameSync", 1], ["writeFileSync", 0]]) {',
    "  const real = fs[name];",
    "  fs[name] = function (...args) {",
    '    if (!String(args[destArg]).replace(/\\\\/g, "/").endsWith(target)) return real.apply(this, args);',
    '    if (when === "half") {',
    "      if (fs.statSync(args[0]).isFile()) { fs.writeSync(fs.openSync(args[1], \"w\"), fs.readFileSync(args[0]).subarray(0, 9)); die(); }",
    "      fs.mkdirSync(args[1], { recursive: true });",
    '      const text = fs.readFileSync(path.join(args[0], "SKILL.md"));',
    '      fs.writeSync(fs.openSync(path.join(args[1], "SKILL.md"), "w"), text.subarray(0, text.length >> 1));',
    "    }",
    '    if (when === "after") real.apply(this, args);',
    "    die();",
    "  };",
    "}",
    "syncBuiltinESMExports();",
  ].join("\n"));
  const killFlags = ["--claude", "--codex", "--profile", "core"];
  const coreSkills = JSON.parse(readFileSync(join(repoRoot, "profiles.json"), "utf8")).profiles.core.skills
    .filter((n) => existsSync(join(repoRoot, "skills", n))).sort();
  const midSkill = coreSkills[coreSkills.length >> 1];
  const ownSkill = coreSkills.at(-1); // the user has a skill of their own under this pack name
  const treeOf = (dir, rel = "", out = {}) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { out[`${r}/`] = ""; treeOf(dir, r, out); } else out[r] = readFileSync(join(dir, r), "utf8");
    }
    return out;
  };
  const treeDiff = (was, now) => [
    ...Object.keys(was).filter((k) => !(k in now)).map((k) => `lost ${k}`),
    ...Object.keys(now).filter((k) => !(k in was)).map((k) => `left ${k}`),
    ...Object.keys(was).filter((k) => k in now && was[k] !== now[k]).map((k) => `changed ${k}`),
  ];
  for (const [i, kill] of [
    `half|.claude/skills/${midSkill}`,
    // Files are copied one by one to keep the user's, whole folders to install the pack's.
    `before|.claude/skills/${ownSkill}/SKILL.md`,
    `half|.claude/skills/${ownSkill}/SKILL.md`,
    `after|.claude/skills/${ownSkill}/SKILL.md`,
    `before|.claude/skills/${ownSkill}`,
    `half|.claude/skills/${ownSkill}`,
    `after|.claude/skills/${ownSkill}`,
    "before|.claude/settings.json",
    "after|.claude/settings.json",
    "before|.codex/AGENTS.md",
    "after|.codex/AGENTS.md",
    `after|.agents/skills/${midSkill}`,
  ].entries()) {
    const home = join(sandbox, `killed-${i}`);
    const put = (rel, text) => { mkdirSync(dirname(join(home, rel)), { recursive: true }); writeFileSync(join(home, rel), text); };
    put(".claude/skills/mine/SKILL.md", "my own skill\n");
    put(`.claude/skills/${ownSkill}/SKILL.md`, "the user's skill of the same name\n");
    put(".claude/settings.json", '{"theme":"dark"}\n');
    put(".codex/AGENTS.md", "# My own rules\n");
    const run = (args, env = {}, node = []) => spawnSync(process.execPath, [...node, installer, ...answered(args)], {
      env: { ...process.env, HOME: home, USERPROFILE: home, KENJI_CLAUDE_MANAGED_DIR: join(home, "no-policy"), ...env },
      encoding: "utf8",
    });
    const killed = () => {
      const r = run(killFlags, { KENJI_TEST_KILL: kill }, ["--require", killShim]);
      expect(r.stderr.includes("kill-shim fired"), `fixture: the install was not killed at ${kill}: ${r.stderr}`);
    };
    const before = treeOf(home);
    killed();
    const v = run(["--verify", ...killFlags]);
    expect(v.status === 1 && v.stderr.includes("did not finish"), `killed at ${kill}: --verify does not say the install did not finish (exit ${v.status})`);
    const un = run(["--uninstall", "--yes"]);
    expect(un.status === 0, `killed at ${kill}: uninstall failed: ${un.stderr}`);
    let diff = treeDiff(before, treeOf(home));
    expect(!diff.length, `killed at ${kill}: uninstall did not put the home back: ${diff.slice(0, 5).join(", ")}${diff.length > 5 ? ` and ${diff.length - 5} more` : ""}`);

    // The user edits a file after the kill, then installs again: that run
    // finishes the job, and uninstall gives back the edited file.
    if (kill !== "before|.claude/settings.json") continue;
    killed();
    put(".claude/settings.json", '{"theme":"light"}\n');
    const edited = { ...before, ".claude/settings.json": '{"theme":"light"}\n' };
    const again = run(killFlags);
    expect(again.status === 0 && again.stdout.includes("did not finish"), `install after a killed one failed, or did not mention it: ${again.stderr}`);
    const v2 = run(["--verify", ...killFlags]);
    expect(v2.status === 0, `--verify failed after the install was run again: ${v2.stderr}`);
    run(["--uninstall", "--yes"]);
    diff = treeDiff(edited, treeOf(home));
    expect(!diff.length, `killed, edited, installed again: uninstall did not put the home back: ${diff.slice(0, 5).join(", ")}`);
  }

  // --typecheck-hook writes a per-repo asyncRewake Stop hook, idempotently,
  // keeps the user's hooks, flags a blocking typecheck hook, and refuses a
  // repo with no typecheck script.
  const repo7 = join(sandbox, "typecheck-repo");
  mkdirSync(join(repo7, ".git"), { recursive: true });
  writeFileSync(join(repo7, "package.json"), JSON.stringify({ name: "probe", scripts: { "type-check": "tsc --noEmit" } }));
  mkdirSync(join(repo7, ".claude"), { recursive: true });
  writeFileSync(join(repo7, ".claude", "settings.json"), JSON.stringify({
    permissions: { allow: ["Bash(npm test)"] },
    hooks: { Stop: [{ hooks: [
      { type: "command", command: "node user-owned-stop.mjs" },
      { type: "command", command: "npm run type-check" },
    ] }] },
  }));
  const runHook = () => execFileSync(process.execPath, [installer, "--yes", "--typecheck-hook"], {
    cwd: repo7, env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox }, stdio: "pipe", encoding: "utf8",
  });
  const firstRun = runHook();
  runHook();
  const s7 = JSON.parse(readFileSync(join(repo7, ".claude", "settings.json"), "utf8"));
  const s7Hooks = (s7.hooks.Stop ?? []).flatMap((g) => g.hooks ?? []);
  const bg = s7Hooks.filter((h) => String(h.command).includes("stop-typecheck.mjs"));
  expect(bg.length === 1 && bg[0].asyncRewake === true && bg[0].command.endsWith(" type-check"),
    `--typecheck-hook did not register one asyncRewake entry for type-check: ${JSON.stringify(bg)}`);
  expect(s7Hooks.some((h) => h.command === "node user-owned-stop.mjs"), "--typecheck-hook removed a user-owned Stop hook");
  expect(s7.permissions?.allow?.[0] === "Bash(npm test)", "--typecheck-hook dropped unrelated settings keys");
  expect(existsSync(join(repo7, ".claude", "hooks", "stop-typecheck.mjs")), "--typecheck-hook did not copy stop-typecheck.mjs");
  expect(firstRun.includes("blocking typecheck Stop hook is still registered"), "--typecheck-hook did not flag the blocking typecheck hook");
  writeFileSync(join(repo7, "package.json"), JSON.stringify({ name: "probe", scripts: {} }));
  let refused = {};
  try { runHook(); } catch (err) { refused = err; }
  expectRefused(refused, 'script. Pass the name', "--typecheck-hook accepted a repo with no typecheck script");

  // Merge must overwrite same-name skills and commands (not leave stale text).
  const marker = "KENJI-OVERWRITE-PROBE-DO-NOT-SHIP";
  const skillProbe = join(curSkills, "research", "SKILL.md");
  const cmdProbe = join(cur, "commands", "research.md");
  writeFileSync(skillProbe, marker);
  writeFileSync(cmdProbe, marker);
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  expect(!readFileSync(skillProbe, "utf8").includes(marker),
    "merge install did not overwrite a stale skill");
  expect(!readFileSync(cmdProbe, "utf8").includes(marker),
    "merge install did not overwrite a stale command");
  expect(readFileSync(skillProbe, "utf8").includes("name: research"),
    "overwritten research skill is missing frontmatter");

  // --verify passes on a good install and fails closed on corruption.
  execFileSync(process.execPath, [installer, "--yes", "--verify"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  // Line endings are not content: a CRLF copy (Windows checkout with
  // core.autocrlf=true) must verify against the LF source in the npm tarball.
  const lfSource = readFileSync(join(repoRoot, "skills", "research", "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
  writeFileSync(skillProbe, lfSource.replace(/\n/g, "\r\n"));
  execFileSync(process.execPath, [installer, "--yes", "--verify"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  writeFileSync(skillProbe, marker);
  let verifyFailed = false;
  try {
    execFileSync(process.execPath, [installer, "--yes", "--verify"], {
      env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
      stdio: "pipe",
    });
  } catch (err) {
    verifyFailed = err.status === 1 && String(err.stderr).includes("research");
  }
  expect(verifyFailed, "--verify did not fail after dest corruption");

  // Stale Cursor-managed babysit copies must be deleted on reinstall.
  const staleBabysit = join(cur, "skills", "babysit");
  mkdirSync(staleBabysit, { recursive: true });
  writeFileSync(join(staleBabysit, "SKILL.md"), marker);
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  expect(!existsSync(staleBabysit), "stale Cursor babysit copy was not deleted");

  // Renamed-skill leftovers must be pruned on Cursor, agents mirror, and Claude.
  const oldName = "kenji-rename-probe-old";
  // An old name goes only where this pack put it: the record says so, or, for an
  // install older than the record, the hooks folder beside it does.
  const recordInstalled = (home, path) => {
    const at = join(home, ".kenji", "install-ledger.json");
    if (!existsSync(at)) return;
    const l = JSON.parse(readFileSync(at, "utf8"));
    l.paths[path] = { kind: "item", existed: false };
    writeFileSync(at, JSON.stringify(l));
  };
  const plantOld = (skillsDir) => {
    mkdirSync(join(skillsDir, oldName), { recursive: true });
    writeFileSync(join(skillsDir, oldName, "SKILL.md"), marker);
    recordInstalled(dirname(dirname(skillsDir)), join(skillsDir, oldName));
  };
  plantOld(join(cur, "skills"));
  plantOld(join(sandbox, ".agents", "skills"));
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: {
      ...process.env,
      HOME: sandbox,
      USERPROFILE: sandbox,
      KENJI_RENAMED_SKILLS: `${oldName}:research`,
    },
    stdio: "pipe",
  });
  expect(!existsSync(join(cur, "skills", oldName)), "Cursor did not prune renamed skill");
  expect(!existsSync(join(sandbox, ".agents", "skills", oldName)), "Agents mirror did not prune renamed skill");
  expect(existsSync(join(curSkills, "research")), "rename prune removed the new skill");

  const sandboxSkill = join(sandbox, "rename-skill-scope");
  const scopedSkills = join(sandboxSkill, ".cursor", "skills");
  plantOld(scopedSkills);
  execFileSync(process.execPath, [installer, "--yes", "--skill", "audit-ux"], {
    env: {
      ...process.env,
      HOME: sandboxSkill,
      USERPROFILE: sandboxSkill,
      KENJI_RENAMED_SKILLS: `${oldName}:research`,
    },
    stdio: "pipe",
  });
  expect(existsSync(join(scopedSkills, oldName)), "--skill scoped install pruned an unrelated renamed dir");

  const sandboxClaude = join(sandbox, "rename-claude");
  mkdirSync(sandboxClaude, { recursive: true });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], {
    env: { ...process.env, HOME: sandboxClaude, USERPROFILE: sandboxClaude },
    stdio: "pipe",
  });
  plantOld(join(sandboxClaude, ".claude", "skills"));
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], {
    env: {
      ...process.env,
      HOME: sandboxClaude,
      USERPROFILE: sandboxClaude,
      KENJI_RENAMED_SKILLS: `${oldName}:research`,
    },
    stdio: "pipe",
  });
  expect(!existsSync(join(sandboxClaude, ".claude", "skills", oldName)), "Claude did not prune renamed skill");
  expect(existsSync(join(sandboxClaude, ".claude", "skills", "research")), "Claude rename prune removed the new skill");

  // Renamed rule files are pruned on both hosts (RENAMED_RULES).
  writeFileSync(join(cur, "rules", "composer-2.5-execution.mdc"), marker);
  writeFileSync(join(sandboxClaude, ".claude", "rules", "composer-2.5-execution.md"), marker);
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], { env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox }, stdio: "pipe" });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], { env: { ...process.env, HOME: sandboxClaude, USERPROFILE: sandboxClaude }, stdio: "pipe" });
  expect(!existsSync(join(cur, "rules", "composer-2.5-execution.mdc")), "Cursor did not prune the renamed rule");
  expect(!existsSync(join(sandboxClaude, ".claude", "rules", "composer-2.5-execution.md")), "Claude did not prune the renamed rule");
  expect(existsSync(join(cur, "rules", "approved-plan-execution.mdc")), "renamed rule missing after prune");

  // Leftovers from older releases: the renamed /plan command and the
  // per-project bundle that older installers copied into global commands.
  // Only the pack's own files go; a user's same-named files stay.
  const packPlan = '---\ndescription: "Research, clarify requirements, and produce an approved implementation plan before writing code (Cursor Plan Mode)"\n---\n\n# Plan\n';
  const claudeCmds = join(sandboxClaude, ".claude", "commands");
  writeFileSync(join(cur, "commands", "plan.md"), packPlan);
  writeFileSync(join(claudeCmds, "plan.md"), '---\ndescription: "my own planning prompt"\n---\n');
  mkdirSync(join(cur, "commands", "native-rn-monorepo"), { recursive: true });
  writeFileSync(join(cur, "commands", "native-rn-monorepo", "rn-verify.md"), marker);
  mkdirSync(join(claudeCmds, "native-rn-monorepo"), { recursive: true });
  writeFileSync(join(claudeCmds, "native-rn-monorepo", "rn-verify.md"), marker);
  writeFileSync(join(claudeCmds, "native-rn-monorepo", "my-note.md"), marker);
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], { env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox }, stdio: "pipe" });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], { env: { ...process.env, HOME: sandboxClaude, USERPROFILE: sandboxClaude }, stdio: "pipe" });
  expect(!existsSync(join(cur, "commands", "plan.md")), "Cursor did not prune the pack's renamed plan.md");
  expect(existsSync(join(claudeCmds, "plan.md")), "installer deleted a user-owned plan.md");
  expect(!existsSync(join(cur, "commands", "native-rn-monorepo")), "Cursor kept the leaked per-project command bundle");
  expect(!existsSync(join(claudeCmds, "native-rn-monorepo", "rn-verify.md")), "Claude kept a leaked bundle command");
  expect(existsSync(join(claudeCmds, "native-rn-monorepo", "my-note.md")), "installer deleted a user file inside the bundle folder");

  // Per-project rule bundles that older installers copied into the global rules
  // dirs are pruned on upgrade; a user's own file in the folder stays.
  const claudeRules = join(sandboxClaude, ".claude", "rules");
  mkdirSync(join(cur, "rules", "project-starter"), { recursive: true });
  writeFileSync(join(cur, "rules", "project-starter", "git.mdc"), marker);
  mkdirSync(join(cur, "rules", "native-rn-monorepo"), { recursive: true });
  writeFileSync(join(cur, "rules", "native-rn-monorepo", "native-ios.mdc"), marker);
  writeFileSync(join(cur, "rules", "native-rn-monorepo", "my-rule.mdc"), marker);
  mkdirSync(join(claudeRules, "project-starter"), { recursive: true });
  writeFileSync(join(claudeRules, "project-starter", "git.md"), marker);
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], { env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox }, stdio: "pipe" });
  execFileSync(process.execPath, [installer, "--yes", "--claude", "--profile", "all"], { env: { ...process.env, HOME: sandboxClaude, USERPROFILE: sandboxClaude }, stdio: "pipe" });
  expect(!existsSync(join(cur, "rules", "project-starter")), "Cursor kept the leaked per-project rule bundle");
  expect(!existsSync(join(cur, "rules", "native-rn-monorepo", "native-ios.mdc")), "Cursor kept a leaked bundle rule");
  expect(existsSync(join(cur, "rules", "native-rn-monorepo", "my-rule.mdc")), "installer deleted a user rule inside the bundle folder");
  expect(!existsSync(join(claudeRules, "project-starter")), "Claude kept the leaked per-project rule bundle");
  rmSync(join(cur, "rules", "native-rn-monorepo"), { recursive: true, force: true });

  const sandboxDry = join(sandbox, "rename-dry");
  plantOld(join(sandboxDry, ".cursor", "skills"));
  execFileSync(process.execPath, [installer, "--yes", "--dry-run"], {
    env: {
      ...process.env,
      HOME: sandboxDry,
      USERPROFILE: sandboxDry,
      KENJI_RENAMED_SKILLS: `${oldName}:research`,
    },
    stdio: "pipe",
  });
  expect(existsSync(join(sandboxDry, ".cursor", "skills", oldName)), "dry-run deleted a renamed skill");

  const plantNamed = (skillsDir, name) => {
    mkdirSync(join(skillsDir, name), { recursive: true });
    writeFileSync(join(skillsDir, name, "SKILL.md"), marker);
  };
  rmSync(join(sandbox, ".kenji"), { recursive: true }); // these were renamed before the record existed
  plantNamed(join(cur, "skills"), "domain-modeling");
  plantNamed(join(cur, "skills"), "grilling");
  plantNamed(join(sandbox, ".agents", "skills"), "domain-modeling");
  plantNamed(join(sandbox, ".agents", "skills"), "grilling");
  execFileSync(process.execPath, [installer, "--yes", "--profile", "all"], {
    env: { ...process.env, HOME: sandbox, USERPROFILE: sandbox },
    stdio: "pipe",
  });
  expect(!existsSync(join(cur, "skills", "domain-modeling")), "Cursor did not prune domain-modeling");
  expect(!existsSync(join(cur, "skills", "grilling")), "Cursor did not prune grilling");
  expect(!existsSync(join(sandbox, ".agents", "skills", "domain-modeling")), "Agents did not prune domain-modeling");
  expect(!existsSync(join(sandbox, ".agents", "skills", "grilling")), "Agents did not prune grilling");
  expect(existsSync(join(curSkills, "docs-domain-modeling")), "docs-domain-modeling missing after rename prune");
  expect(existsSync(join(curSkills, "workflow-grilling")), "workflow-grilling missing after rename prune");

  // An editor's file watcher or an antivirus scan can hold a just-written file
  // for a moment; Windows then fails the next copy over it with EPERM. A
  // preload simulates that lock: a short one must be retried through, and one
  // that never clears must still fail, with a hint, instead of hanging.
  if (process.platform === "win32") {
    const shim = join(sandbox, "lock-shim.cjs");
    writeFileSync(shim, [
      'const fs = require("node:fs");',
      'const { syncBuiltinESMExports } = require("node:module");',
      "const copy = fs.cpSync;",
      "let left = Number(process.env.KENJI_TEST_LOCKS); // -1: the lock never clears",
      "let thrown = 0;",
      "fs.cpSync = function (...args) {",
      "  if (left !== 0) {",
      "    left--; thrown++;",
      '    throw Object.assign(new Error("EPERM: operation not permitted, copyfile (simulated lock)"), { code: "EPERM" });',
      "  }",
      "  return copy.apply(this, args);",
      "};",
      "syncBuiltinESMExports();",
      'process.on("exit", () => process.stderr.write(`lock-shim threw ${thrown}\\n`));',
    ].join("\n"));
    const runLocked = (home, locks) => spawnSync(process.execPath, ["--require", shim, installer, "--claude"], {
      env: { ...process.env, HOME: home, USERPROFILE: home, KENJI_TEST_LOCKS: String(locks) },
      encoding: "utf8",
    });

    const sandboxLock = join(sandbox, "lock-brief");
    const brief = runLocked(sandboxLock, 3);
    expect(brief.status === 0, `install failed under a brief lock: ${brief.stderr}`);
    expect(brief.stderr.includes("lock-shim threw 3"), `simulated lock never fired: ${brief.stderr}`);
    const briefVerify = spawnSync(process.execPath, [installer, "--yes", "--verify", "--claude"], {
      env: { ...process.env, HOME: sandboxLock, USERPROFILE: sandboxLock },
      encoding: "utf8",
    });
    expect(briefVerify.status === 0, `install under a brief lock did not verify: ${briefVerify.stdout}${briefVerify.stderr}`);

    const stuck = runLocked(join(sandbox, "lock-stuck"), -1);
    expect(stuck.status === 1, "install reported success although every copy was locked");
    expect(stuck.stderr.includes("another program is holding"), `no lock hint on a stuck lock: ${stuck.stderr}`);
  }

  // --codex-prompts brings the prompt ports back for Codex CLI before 0.117.0;
  // --verify asks for them only with the flag, and a later plain --codex run
  // leaves the files in place.
  const codexPrompts = join(sandbox, "codex-prompts");
  mkdirSync(codexPrompts, { recursive: true });
  runAs(codexPrompts, ["--codex"]);
  const promptsDir = join(codexPrompts, ".codex", "prompts");
  expect(!existsSync(promptsDir), "--codex alone wrote ~/.codex/prompts");
  expect(spawnAs(codexPrompts, ["--verify", "--codex"]).status === 0,
    "--verify --codex required prompt files that --codex no longer writes");
  expectRefused(spawnAs(codexPrompts, ["--verify", "--codex", "--codex-prompts"]), "missing destination",
    "--verify --codex --codex-prompts passed with no prompt files");
  runAs(codexPrompts, ["--codex", "--codex-prompts"]);
  for (const name of portableNames) {
    expect(existsSync(join(promptsDir, `${name}.md`)), `--codex --codex-prompts: missing ~/.codex/prompts/${name}.md`);
  }
  expect(spawnAs(codexPrompts, ["--verify", "--codex", "--codex-prompts"]).status === 0,
    "--verify --codex --codex-prompts failed right after install");
  runAs(codexPrompts, ["--codex"]);
  expect(countDir(promptsDir) === portableNames.length, "a plain --codex run removed existing prompt files");

  // ---- profiles: --profile, --prune, --list-profiles -----------------------
  // Expected sets come from profiles.json and the directory listing.
  const profiles = JSON.parse(readFileSync(join(repoRoot, "profiles.json"), "utf8")).profiles;
  const isSkillDir = (group) => (name) => statSync(join(repoRoot, group, name)).isDirectory();
  const packSkillDirs = readdirSync(join(repoRoot, "skills")).filter(isSkillDir("skills"));
  const coreNames = new Set(profiles.core.skills);
  const coreOnDisk = packSkillDirs.filter((n) => coreNames.has(n));
  const nonCore = packSkillDirs.filter((n) => !coreNames.has(n));
  const cursorExtraSkills = readdirSync(join(repoRoot, "skills-cursor")).filter((n) => !cursorBuiltinDupes.has(n));
  const sameSet = (dir, names) => JSON.stringify(readdirSync(dir).sort()) === JSON.stringify([...names].sort());
  expect(coreOnDisk.length > 0 && nonCore.length > 0, "fixture: expected skills both inside and outside the core profile");

  // A command is kept when the profile has its main skill: the first one in
  // bold. /test and /uiux pick between several, so any one of them is enough.
  const routerCommands = new Set(["test.md", "uiux.md"]);
  const commandRefs = (file) => {
    const body = readFileSync(join(repoRoot, "commands", file), "utf8").replace(/^---[\s\S]*?\n---/, "");
    const bold = [...body.matchAll(/\*\*`([^`\n]+)`\*\*/g)].map((m) => m[1].trim()).filter((t) => packSkillDirs.includes(t));
    return routerCommands.has(file) ? bold : bold.slice(0, 1);
  };
  const commandFiles = readdirSync(join(repoRoot, "commands")).filter((f) => f.endsWith(".md"));
  const commandsOutsideCore = commandFiles.filter((f) => {
    const refs = commandRefs(f);
    return refs.length > 0 && !refs.some((r) => coreNames.has(r));
  });
  const commandsNamingCore = commandFiles.filter((f) => commandRefs(f).some((r) => coreNames.has(r)));
  const commandsNamingNone = commandFiles.filter((f) => commandRefs(f).length === 0);
  expect(commandsOutsideCore.length > 0 && commandsNamingCore.length > 0,
    "fixture: expected commands both outside and inside the core profile");
  // perf-plan names core follow-up skills, but runs plan-perf-audit, which is not in core.
  expect(commandsOutsideCore.includes("perf-plan.md"), "perf-plan.md should be outside core");
  for (const f of ["test.md", "ship-and-observe.md", "commit.md"]) expect(commandsNamingCore.includes(f), `${f} should be in core`);

  const profileHome = join(sandbox, "profile-core");
  mkdirSync(profileHome, { recursive: true });
  const profileRun = spawnAs(profileHome, ["--profile", "core"]);
  expect(profileRun.status === 0, `--profile core failed: ${profileRun.stderr}`);
  const profileCursorSkills = join(profileHome, ".agents", "skills");
  expect(sameSet(profileCursorSkills, [...coreOnDisk, ...cursorExtraSkills]),
    `--profile core: ~/.agents/skills is not the core set plus skills-cursor (got ${countDir(profileCursorSkills)}, expected ${coreOnDisk.length + cursorExtraSkills.length})`);
  const profileCommands = join(profileHome, ".cursor", "commands");
  for (const f of commandsOutsideCore) expect(!existsSync(join(profileCommands, f)), `--profile core installed ${f}, whose main skill is outside core`);
  for (const f of commandsNamingCore) expect(existsSync(join(profileCommands, f)), `--profile core skipped ${f}, whose main skill is in core`);
  for (const f of commandsNamingNone) expect(existsSync(join(profileCommands, f)), `--profile core skipped ${f}, which runs no pack skill`);
  expect(countDir(profileCommands) === repoCommands - commandsOutsideCore.length,
    `--profile core commands: expected ${repoCommands - commandsOutsideCore.length}, got ${countDir(profileCommands)}`);
  expect(countDir(join(profileHome, ".cursor", "agents")) === repoAgents, "--profile core changed the agents group");
  expect(countDir(join(profileHome, ".cursor", "rules")) === repoCursorRules, "--profile core changed the rules group");
  expect(String(profileRun.stdout).includes("--prune"), "--profile core without --prune did not mention --prune");
  // A bare name can run an old copy from the npx cache, and @latest would report
  // a newer release as a broken install: the hint names the version that ran.
  {
    const { version } = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
    expect(String(profileRun.stdout).includes(`npx @kensaurus/skills@${version} --verify`), "the re-check hint does not name the installed version");
  }
  expect(spawnAs(profileHome, ["--verify", "--profile", "core"]).status === 0, "--verify --profile core failed right after --profile core");
  expect(spawnAs(profileHome, ["--verify"]).status === 0, "--verify without --profile failed on a core-only install");

  // No --profile: core on a first install, everything where more is installed.
  const firstHome = join(sandbox, "first-install");
  mkdirSync(firstHome, { recursive: true });
  const firstOut = String(runAs(firstHome, ["--claude"]));
  const firstSkills = join(firstHome, ".claude", "skills");
  expect(sameSet(firstSkills, coreOnDisk), "a first install is not the core set");
  expect(firstOut.includes("--profile all"), "a first install does not say how to get every skill");
  runAs(firstHome, ["--claude"]);
  expect(!existsSync(join(firstSkills, nonCore[0])), "updating a core install added skills outside core");
  expect(spawnAs(firstHome, ["--verify", "--claude"]).status === 0, "--verify failed after a first install");
  runAs(firstHome, ["--claude", "--profile", "all"]);
  writeFileSync(join(firstSkills, nonCore[0], "SKILL.md"), "old copy\n");
  expectRefused(spawnAs(firstHome, ["--verify", "--claude"]), nonCore[0], "--verify missed an old skill in a full install");
  runAs(firstHome, ["--claude"]);
  expect(!readFileSync(join(firstSkills, nonCore[0], "SKILL.md"), "utf8").startsWith("old copy"), "updating a full install left an old skill behind");

  // Two profiles: the union plus core.
  const firstOther = Object.keys(profiles).find((n) => n !== "core");
  const unionNames = new Set([...coreNames, ...profiles[firstOther].skills]);
  const unionHome = join(sandbox, "profile-union");
  mkdirSync(unionHome, { recursive: true });
  runAs(unionHome, ["--profile", `${firstOther}`, "--only", "skills"]);
  expect(sameSet(join(unionHome, ".agents", "skills"), [...packSkillDirs.filter((n) => unionNames.has(n)), ...cursorExtraSkills]),
    `--profile ${firstOther}: skills are not ${firstOther} plus core plus skills-cursor`);

  // Claude Code: same filter; the listing budget is
  // not raised under a profile, and a value already set is kept.
  const profileClaude = join(sandbox, "profile-claude");
  mkdirSync(profileClaude, { recursive: true });
  runAs(profileClaude, ["--claude", "--profile", "core"]);
  expect(sameSet(join(profileClaude, ".claude", "skills"), coreOnDisk),
    "--claude --profile core: ~/.claude/skills is not the core set");
  for (const f of commandsOutsideCore) expect(!existsSync(join(profileClaude, ".claude", "commands", f)), `--claude --profile core installed ${f}`);
  const profileSettingsPath = join(profileClaude, ".claude", "settings.json");
  const profileSettings = JSON.parse(readFileSync(profileSettingsPath, "utf8"));
  expect(profileSettings.skillListingBudgetFraction === undefined, "--claude --profile core set skillListingBudgetFraction");
  expect(gateEntries(profileSettings.hooks?.Stop ?? []).length === 1, "--claude --profile core did not register the Stop hook");
  expect(spawnAs(profileClaude, ["--verify", "--claude", "--profile", "core"]).status === 0, "--verify --claude --profile core failed");
  profileSettings.skillListingBudgetFraction = 0.05;
  writeFileSync(profileSettingsPath, JSON.stringify(profileSettings, null, 2) + "\n");
  runAs(profileClaude, ["--claude", "--profile", "core"]);
  expect(JSON.parse(readFileSync(profileSettingsPath, "utf8")).skillListingBudgetFraction === 0.05,
    "--claude --profile core changed an existing skillListingBudgetFraction");

  // --prune after a full install: the pack's non-core skills go from every
  // skills directory written; a personal skill and the core skills stay.
  const pruneHome = join(sandbox, "profile-prune");
  mkdirSync(pruneHome, { recursive: true });
  runAs(pruneHome, ["--all", "--profile", "all"]);
  // The pack lives in ~/.claude/skills and ~/.agents/skills; ~/.cursor/skills
  // holds only the user's own skills since 2.18.0 (ADR-0023).
  const pruneDirs = [".claude", ".agents"].map((d) => join(pruneHome, d, "skills"));
  const personal = "my-own-personal-skill";
  for (const dir of [...pruneDirs, join(pruneHome, ".cursor", "skills")]) {
    mkdirSync(join(dir, personal), { recursive: true });
    writeFileSync(join(dir, personal, "SKILL.md"), `---\nname: ${personal}\ndescription: mine\n---\n`);
  }
  const leftIn = (dir) => nonCore.filter((n) => existsSync(join(dir, n))).length;
  runAs(pruneHome, ["--all", "--profile", "core"]);
  for (const dir of pruneDirs) expect(leftIn(dir) === nonCore.length, `--profile core without --prune removed skills from ${dir}`);
  const pruneDry = String(runAs(pruneHome, ["--all", "--profile", "core", "--prune", "--dry-run"]));
  for (const dir of pruneDirs) expect(leftIn(dir) === nonCore.length, `--prune --dry-run removed skills from ${dir}`);
  expect(pruneDry.includes(`would prune ${nonCore.length} `), "--prune --dry-run did not log the removal count");
  const pruneOut = String(runAs(pruneHome, ["--all", "--profile", "core", "--prune"]));
  for (const dir of pruneDirs) {
    expect(leftIn(dir) === 0, `--prune left ${leftIn(dir)} non-core pack skill(s) in ${dir}`);
    expect(existsSync(join(dir, personal, "SKILL.md")), `--prune removed a personal skill from ${dir}`);
    expect(coreOnDisk.every((n) => existsSync(join(dir, n, "SKILL.md"))), `--prune removed a core skill from ${dir}`);
    expect(cursorExtraSkills.every((n) => existsSync(join(dir, n))), `--prune removed a skills-cursor skill from ${dir}`);
  }
  expect(pruneOut.includes(`pruned ${nonCore.length} `), "--prune did not log the removal count");
  expect(existsSync(join(pruneHome, ".cursor", "skills", personal, "SKILL.md")), "--prune touched a personal skill in ~/.cursor/skills");
  expect(readdirSync(join(pruneHome, ".cursor", "skills")).every((n) => n === personal), "pack skills are in ~/.cursor/skills");
  for (const f of commandsOutsideCore) {
    expect(!existsSync(join(pruneHome, ".cursor", "commands", f)), `--prune left command ${f}, which names only non-core skills`);
  }
  // Every pruned folder is copied aside first, so an in-place edit is not lost.
  for (const dir of pruneDirs) {
    const prunedRoot = join(dirname(dir), ".kenji-pruned");
    const stamps = existsSync(prunedRoot) ? readdirSync(prunedRoot) : [];
    const kept = stamps.flatMap((s) => readdirSync(join(prunedRoot, s)).flatMap((label) => readdirSync(join(prunedRoot, s, label))));
    expect(nonCore.every((n) => kept.includes(n)), `--prune did not back up every removed skill beside ${dir}`);
  }
  expect(spawnAs(pruneHome, ["--verify", "--all", "--profile", "core"]).status === 0, "--verify --all --profile core failed after --prune");

  // The shared ~/.agents/skills written for Codex alone is pruned too.
  const pruneCodex = join(sandbox, "profile-prune-codex");
  mkdirSync(pruneCodex, { recursive: true });
  runAs(pruneCodex, ["--codex", "--profile", "all"]);
  runAs(pruneCodex, ["--codex", "--profile", "core", "--prune"]);
  expect(sameSet(join(pruneCodex, ".agents", "skills"), [...coreOnDisk, ...cursorExtraSkills]),
    "--codex --profile core --prune did not leave the core set in ~/.agents/skills");

  // A typo or a stray word must never turn into an install.
  const strictHome = join(sandbox, "strict-args");
  mkdirSync(strictHome, { recursive: true });
  for (const [args, hint] of [
    [["--claude", "--dryrun"], "--dry-run"],
    [["--verfy"], "--verify"],
    [["doctor"], "Unexpected word"],
    [["--claude", "doctor"], "Unexpected word"],
    [["-x"], "Unexpected word"],
    [["--claude=yes"], "does not take a value"],
    [["--skill"], "needs a value"],
    [["--only", "skill"], "--only does not know"],
  ]) {
    const r = spawnAs(strictHome, args);
    expect(r.status === 1, `${args.join(" ")}: exited ${r.status}, expected 1`);
    expect(String(r.stderr).includes(hint), `${args.join(" ")}: message does not say "${hint}": ${r.stderr}`);
    expect(String(r.stderr).includes("Nothing was installed"), `${args.join(" ")}: does not say nothing was installed`);
  }
  expect(readdirSync(strictHome).length === 0, "a rejected command line still wrote files");
  expect(spawnAs(strictHome, ["-h"]).status === 0, "-h did not print help");

  // --verify --auto checks the tools found on this computer, not all four.
  const autoVerify = join(sandbox, "auto-verify");
  mkdirSync(join(autoVerify, ".claude"), { recursive: true });
  const autoRun = runAs(autoVerify, ["--auto"]);
  expect(String(autoRun).includes("/kenji "), "the install did not end with a first thing to try");
  expect(!existsSync(join(autoVerify, ".cursor")), "--auto with only ~/.claude also installed for Cursor");
  expect(spawnAs(autoVerify, ["--verify", "--auto"]).status === 0, "--verify --auto failed right after --auto");
  expectRefused(spawnAs(autoVerify, ["--verify", "--all"]), "missing destination", "fixture: --verify --all should fail after --auto on one tool");

  // Unknown profile: exit 1, the valid names printed, nothing written.
  const badProfile = join(sandbox, "profile-unknown");
  mkdirSync(badProfile, { recursive: true });
  const badRun = spawnAs(badProfile, ["--profile", "core,no-such-profile"]);
  expect(badRun.status === 1, `unknown profile exited ${badRun.status}, expected 1`);
  for (const name of [...Object.keys(profiles), "all"]) {
    expect(String(badRun.stderr).includes(name), `unknown profile: valid name ${name} not printed`);
  }
  expect(readdirSync(badProfile).length === 0, "unknown profile still wrote files");

  // --profile all installs everything; --skill wins over --profile.
  const allHome = join(sandbox, "profile-all");
  mkdirSync(allHome, { recursive: true });
  runAs(allHome, ["--profile", "all"]);
  expect(countDir(join(allHome, ".agents", "skills")) === repoCursorSkills, "--profile all did not install every skill");
  expect(countDir(join(allHome, ".cursor", "commands")) === repoCommands, "--profile all did not install every command");
  expect(spawnAs(allHome, ["--verify"]).status === 0, "--verify failed after --profile all");
  const skillWins = join(sandbox, "profile-skill-wins");
  mkdirSync(skillWins, { recursive: true });
  runAs(skillWins, ["--skill", nonCore[0], "--profile", "core"]);
  expect(sameSet(join(skillWins, ".agents", "skills"), [nonCore[0]]), "--skill did not win over --profile");

  // --list-profiles prints every profile and writes nothing.
  const listHome = join(sandbox, "profile-list");
  mkdirSync(listHome, { recursive: true });
  const listRun = spawnAs(listHome, ["--list-profiles"]);
  expect(listRun.status === 0, "--list-profiles did not exit 0");
  for (const [name, profile] of Object.entries(profiles)) {
    const line = String(listRun.stdout).split("\n").find((l) => l.trim().startsWith(`${name} `)) ?? "";
    expect(line.includes(profile.title) && line.includes(`${profile.skills.length} skill`) && line.includes(profile.description),
      `--list-profiles: no full line for ${name}`);
  }
  expect(readdirSync(listHome).length === 0, "--list-profiles wrote files");

  // --recommend picks the smallest profile set that holds every matched skill
  // (exact enumeration), writes nothing, and says when a job matched nothing.
  const recHome = join(sandbox, "recommend");
  mkdirSync(recHome, { recursive: true });
  const coreOnly = profiles.core.skills[0];
  const webOnly = profiles.web.skills.find((s) => !profiles.core.skills.includes(s)
    && Object.entries(profiles).every(([n, p]) => n === "web" || n === "core" || !p.skills.includes(s)));
  expect(Boolean(webOnly), "fixture: no skill is only in the web profile");
  const recCore = spawnAs(recHome, ["--recommend", coreOnly]);
  expect(recCore.status === 0 && String(recCore.stdout).includes("--profile core"),
    `--recommend of a core skill did not suggest core: ${recCore.stdout}${recCore.stderr}`);
  const recWeb = spawnAs(recHome, ["--recommend", `${coreOnly}; ${webOnly}; 原因だけ`]);
  expect(recWeb.status === 0 && String(recWeb.stdout).includes("--profile web\n"),
    `--recommend did not pick web as the smallest set for ${webOnly}: ${recWeb.stdout}`);
  expect(String(recWeb.stdout).includes("no match"), "--recommend did not report a job that matched nothing");
  const recText = spawnAs(recHome, ["--recommend", "review my changes before the PR"]);
  expect(String(recText.stdout).includes("→ audit-code-review"), `--recommend did not match a plain request: ${recText.stdout}`);
  expectRefused(spawnAs(recHome, ["--recommend"]), "--recommend needs a value", "--recommend without jobs did not fail");
  expect(readdirSync(recHome).length === 0, "--recommend wrote files");

  // 2.18.0 moves Cursor's copy of the pack from ~/.cursor/skills to
  // ~/.agents/skills (ADR-0023): an upgrade moves the pack folders out, backs
  // them up, keeps the user's own skills, and --verify warns about leftovers.
  const moveHome = join(sandbox, "cursor-layout-upgrade");
  const oldCursorSkills = join(moveHome, ".cursor", "skills");
  mkdirSync(oldCursorSkills, { recursive: true });
  cpSync(join(repoRoot, "skills", "research"), join(oldCursorSkills, "research"), { recursive: true });
  writeFileSync(join(oldCursorSkills, "research", "SKILL.md"), readFileSync(join(repoRoot, "skills", "research", "SKILL.md"), "utf8") + "\nmy edit\n");
  mkdirSync(join(oldCursorSkills, "my-cursor-skill"), { recursive: true });
  writeFileSync(join(oldCursorSkills, "my-cursor-skill", "SKILL.md"), "---\nname: my-cursor-skill\ndescription: mine\n---\n");
  // What the old mirror left: copies of the user's own skills in ~/.agents/skills.
  const mirrorDir = join(moveHome, ".agents", "skills");
  const mineSkill = (dir, name, body) => { mkdirSync(join(dir, name), { recursive: true }); writeFileSync(join(dir, name, "SKILL.md"), body); };
  const dupBody = "---\nname: my-dup\ndescription: mine\n---\n";
  for (const name of ["my-dup", "my-dup-untracked", "my-dup-edited"]) mineSkill(oldCursorSkills, name, dupBody);
  mineSkill(mirrorDir, "my-dup", dupBody);
  mineSkill(mirrorDir, "my-dup-untracked", dupBody);
  mineSkill(mirrorDir, "my-dup-edited", dupBody + "edited in ~/.agents\n");
  mkdirSync(join(moveHome, ".kenji"), { recursive: true });
  writeFileSync(join(moveHome, ".kenji", "install-ledger.json"), JSON.stringify({ version: 1, targets: ["cursor"], paths: {
    [join(mirrorDir, "my-dup")]: { kind: "item", existed: false },
    [join(mirrorDir, "my-dup-edited")]: { kind: "item", existed: false },
  } }));
  const verifyBefore = spawnAs(moveHome, ["--verify", "--cursor", "--only", "skills"]);
  expect(String(verifyBefore.stderr).includes("the layout before 2.18.0"), `--verify did not warn about pack skills left in ~/.cursor/skills: ${verifyBefore.stderr}`);
  const moveRun = spawnAs(moveHome, ["--cursor", "--profile", "core"]);
  expect(moveRun.status === 0, `upgrade from the ~/.cursor/skills layout failed: ${moveRun.stderr}`);
  expect(String(moveRun.stdout).includes("moved 1 pack skill(s) out of"), `upgrade did not report the move: ${moveRun.stdout}`);
  expect(!existsSync(join(oldCursorSkills, "research")), "upgrade left the pack's research in ~/.cursor/skills");
  expect(existsSync(join(oldCursorSkills, "my-cursor-skill", "SKILL.md")), "upgrade removed the user's own Cursor skill");
  expect(!existsSync(join(moveHome, ".agents", "skills", "my-cursor-skill")), "the user's own Cursor skill was copied to ~/.agents/skills");
  expect(!existsSync(join(mirrorDir, "my-dup")), "the old mirror's identical copy of a user skill stayed in ~/.agents/skills");
  expect(existsSync(join(oldCursorSkills, "my-dup", "SKILL.md")), "the original user skill in ~/.cursor/skills was removed");
  expect(existsSync(join(mirrorDir, "my-dup-untracked", "SKILL.md")), "a copy the ledger does not record was removed");
  expect(existsSync(join(mirrorDir, "my-dup-edited", "SKILL.md")), "a copy that differs from the original was removed");
  expect(String(moveRun.stdout).includes("removed 1 copy(ies) of your own Cursor skills"), `the mirror cleanup was not reported: ${moveRun.stdout}`);
  const mirrorAside = join(moveHome, ".agents", ".kenji-pruned");
  expect(existsSync(mirrorAside) && readdirSync(mirrorAside).some((st) => existsSync(join(mirrorAside, st, "mirror-copies", "my-dup", "SKILL.md"))),
    "the removed mirror copy was not kept aside");
  expect(existsSync(join(moveHome, ".agents", "skills", "research", "SKILL.md")), "upgrade did not put research in ~/.agents/skills");
  const movedCopies = existsSync(join(moveHome, ".cursor", ".kenji-pruned"))
    ? readdirSync(join(moveHome, ".cursor", ".kenji-pruned")).map((st) => join(moveHome, ".cursor", ".kenji-pruned", st, "cursor-skills-moved", "research", "SKILL.md"))
    : [];
  expect(movedCopies.some((f) => existsSync(f) && readFileSync(f, "utf8").includes("my edit")), "the moved copy (with the user's edit) was not backed up");
  const verifyAfter = spawnAs(moveHome, ["--verify", "--cursor", "--profile", "core"]);
  expect(verifyAfter.status === 0 && !String(verifyAfter.stderr).includes("before 2.18.0"), `--verify after the move: ${verifyAfter.stderr}`);
  // A --link install left links (junctions on Windows) in ~/.cursor/skills:
  // the upgrade removes the link only, and what it points to keeps every file.
  const linkHome = join(sandbox, "cursor-link-upgrade");
  const linkTarget = join(sandbox, "link-target-research");
  cpSync(join(repoRoot, "skills", "research"), linkTarget, { recursive: true });
  mkdirSync(join(linkHome, ".cursor", "skills"), { recursive: true });
  symlinkSync(linkTarget, join(linkHome, ".cursor", "skills", "research"), process.platform === "win32" ? "junction" : "dir");
  const targetFiles = readdirSync(linkTarget, { recursive: true }).length;
  const linkRun = spawnAs(linkHome, ["--cursor", "--profile", "core"]);
  expect(linkRun.status === 0, `upgrade over a linked skill failed: ${linkRun.stderr}`);
  expect(!existsSync(join(linkHome, ".cursor", "skills", "research")), "the link in ~/.cursor/skills was not removed");
  expect(readdirSync(linkTarget, { recursive: true }).length === targetFiles, "removing the link changed what it pointed to");

  // --clean wipes the pack's folders in ~/.agents/skills and leaves
  // ~/.cursor/skills, which now holds only the user's skills, even with --no-backup.
  const cleanHome = join(sandbox, "cursor-clean");
  mkdirSync(cleanHome, { recursive: true });
  expect(spawnAs(cleanHome, ["--cursor", "--profile", "core"]).status === 0, "fixture install for --clean failed");
  writeFileSync(join(cleanHome, ".agents", "skills", "research", "stale.txt"), "left by an old release");
  mineSkill(join(cleanHome, ".cursor", "skills"), "my-precious", "---\nname: my-precious\ndescription: mine\n---\n");
  expect(spawnAs(cleanHome, ["--cursor", "--profile", "core", "--clean", "--no-backup"]).status === 0, "--cursor --clean failed");
  expect(!existsSync(join(cleanHome, ".agents", "skills", "research", "stale.txt")), "--clean left a stale file in a pack folder in ~/.agents/skills");
  expect(existsSync(join(cleanHome, ".agents", "skills", "research", "SKILL.md")), "--clean did not reinstall research");
  expect(existsSync(join(cleanHome, ".cursor", "skills", "my-precious", "SKILL.md")), "--clean --no-backup deleted the user's own Cursor skill");

  // With Codex set up, a mirror copy is Codex's only copy of that skill: it stays.
  const codexKeeps = join(sandbox, "mirror-copy-codex");
  mineSkill(join(codexKeeps, ".cursor", "skills"), "my-dup", dupBody);
  mineSkill(join(codexKeeps, ".agents", "skills"), "my-dup", dupBody);
  mkdirSync(join(codexKeeps, ".codex"), { recursive: true });
  mkdirSync(join(codexKeeps, ".kenji"), { recursive: true });
  writeFileSync(join(codexKeeps, ".kenji", "install-ledger.json"), JSON.stringify({ version: 1, targets: ["cursor"], paths: {
    [join(codexKeeps, ".agents", "skills", "my-dup")]: { kind: "item", existed: false },
  } }));
  expect(spawnAs(codexKeeps, ["--cursor", "--profile", "core"]).status === 0, "install with Codex set up failed");
  expect(existsSync(join(codexKeeps, ".agents", "skills", "my-dup", "SKILL.md")), "the mirror cleanup removed a skill Codex reads");

  // A folder named like a Cursor builtin in ~/.agents/skills may be another
  // tool's: it is copied aside before it goes.
  const builtinHome = join(sandbox, "builtin-name");
  mineSkill(join(builtinHome, ".agents", "skills"), "canvas", "---\nname: canvas\ndescription: another tool's\n---\n");
  expect(spawnAs(builtinHome, ["--cursor", "--profile", "core"]).status === 0, "install with a builtin-named folder failed");
  expect(!existsSync(join(builtinHome, ".agents", "skills", "canvas")), "a Cursor builtin name stayed in ~/.agents/skills");
  const builtinKept = join(builtinHome, ".agents", ".kenji-pruned");
  expect(existsSync(builtinKept) && readdirSync(builtinKept).some((st) => existsSync(join(builtinKept, st, "agents-cursor-builtins", "canvas", "SKILL.md"))),
    "the builtin-named folder was removed without a copy");

  // Someone who removed the old duplicates by linking one skills folder to the
  // other has one folder under two names: nothing may be moved or removed
  // there, in either direction, even with a ledger entry for their own skill.
  // On Windows a junction's target may be typed in another case (c:\users\…):
  // the same folder under a different spelling must still count as one.
  const respell = (p) => (process.platform === "win32" ? p[0].toLowerCase() + p.slice(1) : p);
  const aliasCases = [
    ["agents-is-link", [".agents", "skills"], [".cursor", "skills"], (p) => p],
    ["cursor-is-link", [".cursor", "skills"], [".agents", "skills"], (p) => p],
  ];
  if (process.platform === "win32") {
    aliasCases.push(["agents-is-link-respelled", [".agents", "skills"], [".cursor", "skills"], respell]);
    aliasCases.push(["cursor-is-link-respelled", [".cursor", "skills"], [".agents", "skills"], respell]);
  }
  for (const [label, linkFrom, linkTo, spell] of aliasCases) {
    const home = join(sandbox, `alias-${label}`);
    const real = join(home, ...linkTo);
    mineSkill(real, "my-own", "---\nname: my-own\ndescription: mine\n---\n");
    mkdirSync(join(home, linkFrom[0]), { recursive: true });
    symlinkSync(spell(real), join(home, ...linkFrom), process.platform === "win32" ? "junction" : "dir");
    mkdirSync(join(home, ".kenji"), { recursive: true });
    writeFileSync(join(home, ".kenji", "install-ledger.json"), JSON.stringify({ version: 1, targets: ["cursor"], paths: {
      [join(home, ".agents", "skills", "my-own")]: { kind: "item", existed: false },
    } }));
    const r = spawnAs(home, ["--cursor", "--profile", "core"]);
    expect(r.status === 0, `${label}: install over linked skills folders failed: ${r.stderr}`);
    expect(String(r.stdout).includes("are one folder (a link)"), `${label}: the install did not say the folders are one`);
    expect(existsSync(join(real, "my-own", "SKILL.md")), `${label}: the user's own skill was deleted`);
    expect(existsSync(join(real, "research", "SKILL.md")), `${label}: the pack was deleted after it was written`);
    const v = spawnAs(home, ["--verify", "--cursor", "--profile", "core"]);
    expect(v.status === 0 && !String(v.stderr).includes("still holds"), `${label}: --verify over linked folders: ${v.stderr}`);
  }

  // With ~/.agents and ~/.cursor as one folder (either linked to the other),
  // --clean then --restore, and --uninstall, keep the user's own skill.
  for (const [label, linkName, realName] of [["agents-parent-link", ".agents", ".cursor"], ["cursor-parent-link", ".cursor", ".agents"]]) {
    const home = join(sandbox, `parent-alias-${label}`);
    const realSkills = join(home, realName, "skills");
    mineSkill(realSkills, "my-own", "---\nname: my-own\ndescription: mine\n---\n");
    symlinkSync(join(home, realName), join(home, linkName), process.platform === "win32" ? "junction" : "dir");
    mkdirSync(join(home, ".kenji"), { recursive: true });
    writeFileSync(join(home, ".kenji", "install-ledger.json"), JSON.stringify({ version: 1, targets: ["cursor"], paths: {
      [join(home, ".agents", "skills", "my-own")]: { kind: "item", existed: false },
    } }));
    expect(spawnAs(home, ["--cursor", "--profile", "core"]).status === 0, `${label}: install failed`);
    expect(spawnAs(home, ["--cursor", "--profile", "core", "--clean"]).status === 0, `${label}: --clean failed`);
    const restore = spawnAs(home, ["--restore", "--cursor"]);
    expect(restore.status === 0, `${label}: --restore failed: ${restore.stderr}`);
    expect(existsSync(join(realSkills, "my-own", "SKILL.md")), `${label}: --clean then --restore deleted the user's own skill`);
    const un = spawnAs(home, ["--uninstall", "--cursor", "--yes"]);
    expect(un.status === 0, `${label}: --uninstall failed: ${un.stderr}`);
    expect(existsSync(join(realSkills, "my-own", "SKILL.md")), `${label}: --uninstall deleted the user's own skill through the link`);
  }

  // --restore merges into a skills folder that is also ~/.agents/skills, so a
  // rollback brings everything in the backup back and removes nothing.
  const linkKind = process.platform === "win32" ? "junction" : "dir";
  for (const [label, base, installArgs, restoreArgs, mine] of [
    ["claude-shared", ".claude", ["--claude", "--clean", "--profile", "core"], ["--restore", "--claude"], "my-claude"],
    ["cursor-legacy-shared", ".cursor", ["--cursor", "--clean", "--no-agents-mirror", "--profile", "core"], ["--restore"], "my-own"],
  ]) {
    const home = join(sandbox, `restore-${label}`);
    const realSkills = join(home, base, "skills");
    mineSkill(realSkills, mine, `---\nname: ${mine}\ndescription: mine\n---\n`);
    mineSkill(realSkills, "codex-thing", "---\nname: codex-thing\ndescription: another tool's\n---\n");
    mkdirSync(join(home, ".agents"), { recursive: true });
    symlinkSync(realSkills, join(home, ".agents", "skills"), linkKind);
    expect(spawnAs(home, installArgs).status === 0, `${label}: --clean install failed`);
    const r = spawnAs(home, restoreArgs);
    expect(r.status === 0 && String(r.stdout).includes("merged"), `${label}: --restore did not merge: ${r.stdout}${r.stderr}`);
    expect(existsSync(join(realSkills, mine, "SKILL.md")) && existsSync(join(realSkills, "codex-thing", "SKILL.md")),
      `${label}: --restore did not bring back the skills in the backup`);
  }

  // A 2.17-era ledger names one folder twice once the folders are linked:
  // --uninstall removes it once and finishes.
  const twice = join(sandbox, "uninstall-twice");
  mineSkill(join(twice, ".cursor", "skills"), "research", "---\nname: research\ndescription: x\n---\n");
  symlinkSync(join(twice, ".cursor"), join(twice, ".agents"), linkKind);
  mkdirSync(join(twice, ".kenji"), { recursive: true });
  writeFileSync(join(twice, ".kenji", "install-ledger.json"), JSON.stringify({ version: 1, targets: ["cursor"], paths: {
    [join(twice, ".cursor", "skills", "research")]: { kind: "item", existed: false },
    [join(twice, ".agents", "skills", "research")]: { kind: "item", existed: false },
  } }));
  const twiceRun = spawnAs(twice, ["--uninstall", "--cursor", "--yes"]);
  expect(twiceRun.status === 0, `--uninstall with one folder named twice failed: ${twiceRun.stderr}`);

  // One skill folder linked to the other (a per-skill junction): neither copy
  // of it may be deleted.
  const perSkill = join(sandbox, "alias-per-skill");
  const oldResearch = join(perSkill, ".cursor", "skills", "research");
  cpSync(join(repoRoot, "skills", "research"), oldResearch, { recursive: true });
  mkdirSync(join(perSkill, ".agents", "skills"), { recursive: true });
  symlinkSync(respell(oldResearch), join(perSkill, ".agents", "skills", "research"), process.platform === "win32" ? "junction" : "dir");
  const perSkillRun = spawnAs(perSkill, ["--cursor", "--profile", "core"]);
  expect(perSkillRun.status === 0, `per-skill link: install failed: ${perSkillRun.stderr}`);
  const agentsResearch = join(perSkill, ".agents", "skills", "research");
  expect(existsSync(join(agentsResearch, "SKILL.md")) && !lstatSync(agentsResearch).isSymbolicLink(),
    "per-skill link: ~/.agents/skills/research is not a real copy");
  const perSkillAside = join(perSkill, ".cursor", ".kenji-pruned");
  expect(existsSync(perSkillAside) && readdirSync(perSkillAside).some((st) => existsSync(join(perSkillAside, st, "cursor-skills-moved", "research", "SKILL.md"))),
    "per-skill link: the old research folder was not kept aside");

  // --no-agents-mirror keeps the old layout: skills in ~/.cursor/skills, nothing in ~/.agents.
  const legacyHome = join(sandbox, "cursor-legacy-layout");
  mkdirSync(legacyHome, { recursive: true });
  expect(spawnAs(legacyHome, ["--cursor", "--profile", "core", "--no-agents-mirror"]).status === 0, "--no-agents-mirror install failed");
  expect(existsSync(join(legacyHome, ".cursor", "skills", "research", "SKILL.md")), "--no-agents-mirror did not write ~/.cursor/skills");
  expect(!existsSync(join(legacyHome, ".agents")), "--no-agents-mirror wrote ~/.agents");
  expect(spawnAs(legacyHome, ["--verify", "--cursor", "--profile", "core", "--no-agents-mirror"]).status === 0, "--verify --no-agents-mirror failed");

  // The install names its version first and says where /kenji is typed.
  expect(/^kenji installer \d+\.\d+\.\d+ \(@kensaurus\/skills\)/.test(String(moveRun.stdout)), `install did not print its version first: ${String(moveRun.stdout).slice(0, 120)}`);
  expect(String(moveRun.stdout).includes("in its chat box (not in this terminal)"), "the closing hint does not say where to type /kenji");
  // Codex reads AGENTS.md up to a byte limit: a merged file over half of it warns.
  const capHome = join(sandbox, "codex-cap");
  mkdirSync(capHome, { recursive: true });
  const capRun = spawnSync(process.execPath, [installer, "--yes", "--codex", "--profile", "core"], {
    env: { ...process.env, HOME: capHome, USERPROFILE: capHome, KENJI_CODEX_DOC_MAX_BYTES: "2000" }, stdio: "pipe",
  });
  expect(String(capRun.stderr).includes("project_doc_max_bytes"), `no warning for an AGENTS.md near Codex's limit: ${capRun.stderr}`);
  expect(!String(spawnAs(capHome, ["--codex", "--profile", "core"]).stderr).includes("project_doc_max_bytes"), "warned at the default 32 KiB limit");

  // Codex 0.176.0+ hides skill descriptions: the installer says how to bring
  // them back, once, and never edits config.toml itself.
  const codexHome = join(sandbox, "codex-hint");
  mkdirSync(codexHome, { recursive: true });
  const codexFirst = spawnAs(codexHome, ["--codex", "--profile", "core"]);
  expect(String(codexFirst.stdout).includes("omit_skill_descriptions = false"), "--codex did not print the description hint");
  expect(!existsSync(join(codexHome, ".codex", "config.toml")), "--codex wrote config.toml");
  writeFileSync(join(codexHome, ".codex", "config.toml"), "[features]\nomit_skill_descriptions = false\n");
  const codexAgain = spawnAs(codexHome, ["--codex", "--profile", "core"]);
  expect(!String(codexAgain.stdout).includes("omit_skill_descriptions"), "--codex repeated the hint after config.toml set the key");

  // Official npm bin is the .js wrapper (Windows cmd-shim friendly).
  expect(existsSync(join(repoRoot, "bin", "kenji.js")), "missing bin/kenji.js");
  const wrapperHelp = execFileSync(process.execPath, [join(repoRoot, "bin", "kenji.js"), "--help"], {
    encoding: "utf8",
  });
  expect(wrapperHelp.includes("kenji installer"), "bin/kenji.js --help did not run installer");

  // From a clone on Windows, `npx @kensaurus/skills` becomes `cmd /c kenji`
  // and cmd looks in the current directory. The cwd shim must exist and run.
  expect(existsSync(join(repoRoot, "kenji.cmd")), "missing Windows cwd shim kenji.cmd");
  if (process.platform === "win32") {
    // Hardened shells export NoDefaultCurrentDirectoryInExePath=1, which stops
    // cmd.exe searching the cwd for the shim at all (npx from a clone fails
    // there regardless of this package). Clear it for the child so the test
    // exercises the shim the way a standard Windows shell resolves it.
    const cmdEnv = { ...process.env };
    delete cmdEnv.NoDefaultCurrentDirectoryInExePath;
    const cmdHelp = execFileSync("cmd.exe", ["/c", "kenji.cmd", "--help"], {
      cwd: repoRoot,
      encoding: "utf8",
      env: cmdEnv,
    });
    expect(cmdHelp.includes("kenji installer"), "kenji.cmd --help did not run installer");
    // The explicit-path form must work even under the hardened setting.
    const cmdHelpExplicit = execFileSync("cmd.exe", ["/c", ".\\kenji.cmd", "--help"], {
      cwd: repoRoot,
      encoding: "utf8",
    });
    expect(cmdHelpExplicit.includes("kenji installer"), ".\\kenji.cmd --help did not run installer");
  }

  // --antigravity writes the pack's skills to ~/.gemini/config/skills and
  // nothing else; --verify with the same flag passes; the packed profiles file
  // travels with the package.
  const sandboxAgy = mkdtempSync(join(tmpdir(), "kenji-agy-"));
  try {
    const agyEnv = { ...process.env, HOME: sandboxAgy, USERPROFILE: sandboxAgy };
    execFileSync(process.execPath, [installer, "--yes", "--antigravity", "--profile", "all"], { env: agyEnv, stdio: "pipe" });
    const agySkills = join(sandboxAgy, ".gemini", "config", "skills");
    expect(countDir(agySkills) >= repoGeneralSkills,
      `--antigravity: expected at least ${repoGeneralSkills} skills in ~/.gemini/config/skills, got ${countDir(agySkills)}`);
    expect(!existsSync(join(sandboxAgy, ".cursor")), "--antigravity must not write ~/.cursor");
    expect(!existsSync(join(sandboxAgy, ".agents")), "--antigravity must not write ~/.agents");
    execFileSync(process.execPath, [installer, "--yes", "--antigravity", "--verify"], { env: agyEnv, stdio: "pipe" });
  } finally {
    removeTree(sandboxAgy);
  }

  // Packed tarball (what npm publish ships) must expose a working bin.
  const packDir = mkdtempSync(join(tmpdir(), "kenji-pack-"));
  try {
    execSync("npm pack --pack-destination " + JSON.stringify(packDir), {
      cwd: repoRoot,
      stdio: "pipe",
    });
    const tgz = readdirSync(packDir).find((name) => name.endsWith(".tgz"));
    expect(Boolean(tgz), "npm pack did not produce a tarball");
    if (tgz) {
      execSync("tar -xzf " + JSON.stringify(tgz), { cwd: packDir, stdio: "pipe" });
      const packedPkg = JSON.parse(readFileSync(join(packDir, "package", "package.json"), "utf8"));
      expect(packedPkg.bin?.["kenji"] === "bin/kenji.js",
        `packed bin must be bin/kenji.js, got ${packedPkg.bin?.["kenji"]}`);
      const packedHelp = execFileSync(
        process.execPath,
        [join(packDir, "package", "bin", "kenji.js"), "--help"],
        { encoding: "utf8" },
      );
      expect(packedHelp.includes("kenji installer"), "packed bin/kenji.js --help failed");
      for (const shipped of ["profiles.json", "plugin.json", "gemini-extension.json", "skills/kenji/SKILL.md", "skills/kenji/references/index-audit.md", "skills/deploy-npm/agents/openai.yaml"]) {
        expect(existsSync(join(packDir, "package", shipped)), `packed tarball is missing ${shipped}`);
      }
    }
  } finally {
    removeTree(packDir);
  }
} catch (err) {
  fail.push("installer threw: " + (err.stderr?.toString() || err.message));
} finally {
  removeTree(sandbox);
  removeTree(repoRoot);
}

if (fail.length) {
  console.error("✗ install smoke test FAILED:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log("✓ install smoke test passed (merge + --skill, files preserved).");
