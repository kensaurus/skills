#!/usr/bin/env node
/**
 * --uninstall round trips. Each case installs into a throwaway HOME, runs
 * --uninstall --yes, and requires the HOME to match its starting state byte
 * for byte: every folder, every file, every file's bytes.
 *
 *   node scripts/test-uninstall.mjs   # exit 0 on pass, 1 on failure
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const installer = join(repoRoot, "bin", "install.mjs");

/** These tests are about the whole install, so they take the recommended
 *  answers. scripts/test-choices.mjs covers the questions themselves. */
function answered(args) {
  return args.some((a) => a === "--uninstall" || /^--(?:with|no)-(?:rules|extras)$/.test(a)) ? args : [...args, "--yes"];
}
const failures = [];
const expect = (cond, msg) => { if (!cond) failures.push(msg); };

/** Every path under root: "D" for a folder, the sha256 of the bytes for a file. */
function snapshot(root) {
  const out = new Map();
  const walk = (rel) => {
    const p = rel ? join(root, rel) : root;
    const st = lstatSync(p);
    if (st.isDirectory()) {
      if (rel) out.set(rel, "D");
      for (const name of readdirSync(p).sort()) walk(rel ? `${rel}/${name}` : name);
    } else {
      out.set(rel, createHash("sha256").update(readFileSync(p)).digest("hex"));
    }
  };
  walk("");
  return out;
}

function diff(before, after) {
  const lines = [];
  for (const [k, v] of before) if (after.get(k) !== v) lines.push(after.has(k) ? `changed ${k}` : `missing ${k}`);
  for (const k of after.keys()) if (!before.has(k)) lines.push(`left behind ${k}`);
  return lines;
}

function run(home, args) {
  return execFileSync(process.execPath, [installer, ...answered(args)], {
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });
}

function write(home, rel, text) {
  const p = join(home, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
}

/** A home that already holds the user's own files in every place the installer writes. */
function seedUserFiles(home) {
  write(home, ".claude/settings.json", '{\n\t"model": "opus",\n\t"hooks": { "Stop": [ { "hooks": [ { "type": "command", "command": "echo mine" } ] } ] }\n}\n');
  write(home, ".claude/skills/my-own/SKILL.md", "---\nname: my-own\ndescription: mine\n---\nmine\n");
  write(home, ".cursor/hooks.json", '{"version":1,"hooks":{"stop":[{"command":"node mine.mjs"}]}}');
  write(home, ".cursor/mcp.json", '{ "mcpServers": {} }\r\n');
  write(home, ".cursor/skills/my-cursor-skill/SKILL.md", "---\nname: my-cursor-skill\ndescription: mine\n---\n");
  write(home, ".codex/AGENTS.md", "# My own Codex rules\n");
  write(home, ".gemini/GEMINI.md", "# My own Gemini rules\r\n");
  write(home, ".gemini/config/settings.json", "{}\n");
  write(home, ".agents/skills/from-another-installer/SKILL.md", "---\nname: x\ndescription: y\n---\n");
}

function roundTrip(name, { seed = false, installs, uninstall }) {
  const home = mkdtempSync(join(tmpdir(), "kenji-uninstall-"));
  try {
    if (seed) seedUserFiles(home);
    const before = snapshot(home);
    for (const args of installs) run(home, args);
    const installed = snapshot(home);
    expect(installed.size > before.size + 50, `${name}: the install wrote almost nothing (${installed.size - before.size} paths)`);
    expect(existsSync(join(home, ".kenji", "install-ledger.json")), `${name}: no install ledger was written`);

    // The plan alone changes nothing, with --dry-run or without --yes.
    run(home, [...uninstall, "--dry-run"]);
    const out = run(home, uninstall);
    expect(/--yes/.test(out), `${name}: without --yes and without a terminal, it should ask for --yes`);
    expect(diff(installed, snapshot(home)).length === 0, `${name}: showing the plan changed files`);

    run(home, [...uninstall, "--yes"]);
    const d = diff(before, snapshot(home));
    expect(d.length === 0, `${name}: the home is not as it was:\n    ${d.slice(0, 12).join("\n    ")}${d.length > 12 ? `\n    …${d.length - 12} more` : ""}`);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

roundTrip("Cursor, empty home", { installs: [["--cursor"]], uninstall: ["--uninstall", "--cursor"] });
roundTrip("Claude Code, empty home", { installs: [["--claude"]], uninstall: ["--uninstall", "--claude"] });
roundTrip("Codex CLI, empty home", { installs: [["--codex"]], uninstall: ["--uninstall", "--codex"] });
roundTrip("Gemini CLI, empty home", { installs: [["--gemini"]], uninstall: ["--uninstall", "--gemini"] });
roundTrip("Antigravity CLI, empty home", { installs: [["--antigravity"]], uninstall: ["--uninstall", "--antigravity"] });
roundTrip("all four, empty home", { installs: [["--all"]], uninstall: ["--uninstall"] });
roundTrip("every target over the user's own files, installed twice", {
  seed: true,
  installs: [["--all"], ["--all"], ["--antigravity"]],
  uninstall: ["--uninstall"],
});
roundTrip("--auto over the user's own files", { seed: true, installs: [["--auto"]], uninstall: ["--uninstall", "--auto"] });
roundTrip("a profile, then the full pack", { seed: true, installs: [["--claude", "--profile", "core"], ["--claude", "--profile", "all"]], uninstall: ["--uninstall", "--claude"] });

// One agent at a time: removing Claude Code leaves Cursor whole, then the rest goes.
{
  const home = mkdtempSync(join(tmpdir(), "kenji-uninstall-"));
  try {
    seedUserFiles(home);
    const before = snapshot(home);
    run(home, ["--all"]);
    run(home, ["--uninstall", "--claude", "--yes"]);
    expect(!existsSync(join(home, ".claude", "kenji-hooks")), "partial: Claude Code hooks are still there");
    expect(!existsSync(join(home, ".claude", "skills", "research")), "partial: Claude Code skills are still there");
    expect(readFileSync(join(home, ".claude", "settings.json"), "utf8").includes('\t"model": "opus"'), "partial: settings.json was not restored");
    let cursorOk = true;
    try { run(home, ["--verify", "--cursor"]); } catch { cursorOk = false; }
    expect(cursorOk, "partial: removing Claude Code broke the Cursor install");
    expect(existsSync(join(home, ".agents", "skills", "research")), "partial: the shared ~/.agents/skills was cleared while Cursor, Codex and Gemini still use it");
    run(home, ["--uninstall", "--yes"]);
    const d = diff(before, snapshot(home));
    expect(d.length === 0, `partial then full: the home is not as it was:\n    ${d.slice(0, 12).join("\n    ")}`);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

// An install made before the ledger existed: remove the pack's files by name, keep the user's.
{
  const home = mkdtempSync(join(tmpdir(), "kenji-uninstall-"));
  try {
    seedUserFiles(home);
    run(home, ["--claude", "--cursor"]);
    rmSync(join(home, ".kenji"), { recursive: true, force: true });
    run(home, ["--uninstall", "--yes"]);
    for (const base of [".claude", ".cursor"]) {
      expect(!existsSync(join(home, base, "skills", "research")), `no ledger: ${base}/skills/research is still there`);
      expect(!existsSync(join(home, base, "kenji-hooks")), `no ledger: ${base}/kenji-hooks is still there`);
      expect(!existsSync(join(home, base, "commands", "commit.md")), `no ledger: ${base}/commands/commit.md is still there`);
    }
    expect(existsSync(join(home, ".claude", "skills", "my-own", "SKILL.md")), "no ledger: the user's own skill was removed");
    const settings = readFileSync(join(home, ".claude", "settings.json"), "utf8");
    expect(!settings.includes("kenji-hooks") && settings.includes("echo mine"), "no ledger: settings.json still has the pack's hooks, or lost the user's");
    const hooks = readFileSync(join(home, ".cursor", "hooks.json"), "utf8");
    expect(!hooks.includes("completion-gate") && hooks.includes("mine.mjs"), "no ledger: hooks.json still has the pack's hook, or lost the user's");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

if (failures.length) {
  console.error(`✗ uninstall tests failed (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log("✓ uninstall tests passed (every target round-trips to a byte-identical home).");
