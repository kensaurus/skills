#!/usr/bin/env node
/**
 * !! Do NOT push to the `claude-directory` branch until the owner says so
 * !! (2026-12-07). The listing was refused because its name, `kenji`, matches an
 * !! older listing. A new commit there replaces the refused version and ends
 * !! the chance to appeal. Renaming and appealing are the owner's decisions.
 *
 * FILE: build-directory-plugin.mjs
 * PURPOSE: Build the plugin folder submitted to the Claude directory
 * (claude.ai/directory) from this repo, with nothing typed by hand: the skill
 * list comes from profiles.json (`core`), the version and manifest fields from
 * package.json and .claude-plugin/plugin.json, the README from each skill's
 * own description, the icon from assets/logo.png.
 *
 * Why a separate folder: an organization without Verified status may list
 * only text files and images (no hooks, no bin/, no local MCP servers), about
 * 500 KiB of text in all and under 256 KiB per file. The core profile fits;
 * the full pack (hooks, CLI, ~1.4 MB of skills) installs with npx instead.
 * The folder is committed on the `claude-directory` branch, which the
 * directory tracks; the repo root stays the full pack.
 *
 * USAGE:
 *   node scripts/build-directory-plugin.mjs [outDir]     # default dist/claude-directory/plugins/kenji
 *   node scripts/build-directory-plugin.mjs --check      # build to a temp dir and run the checks only
 *   node scripts/build-directory-plugin.mjs --check --validate   # and fail if the `claude` CLI is missing
 *
 * CHECKS: size and file types; every link, skill, command, file and hook the
 * text names is in the folder; every npx call is pinned or local-only; every
 * command and MCP call in the text is covered by the README's list of what the
 * plugin runs; `claude plugin validate --profile directory --strict`.
 */
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { directoryText, namesIn } from "./lib/directory-text.mjs";
import { disclosure, launchers, readText, unclassified, walkFiles } from "./lib/pack-scan.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const out = checkOnly
  ? join(mkdtempSync(join(tmpdir(), "kenji-directory-")), "kenji")
  : resolve(root, args.find((a) => !a.startsWith("--")) || "dist/claude-directory/plugins/kenji");
// Where the directory reads the listing from (the submission's source).
const LISTING_BRANCH = "claude-directory";
const LISTING_PATH = "plugins/kenji";

// Community-tier limits (claude.com/docs/plugins/pre-submission-checklist and
// the developer portal's non-Verified rules).
const MAX_TEXT_BYTES = 500 * 1024;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_FILES = 512;
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);
const TEXT_EXT = new Set([".md", ".txt", ".json", ".yaml", ".yml"]);

const readJson = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const pkg = readJson("package.json");
const manifest = readJson(".claude-plugin/plugin.json");
const core = readJson("profiles.json").profiles.core;

function frontmatter(file) {
  const m = readFileSync(file, "utf8").replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const desc = `\n${m[1]}`.match(/\ndescription:\s*(>-?|\|-?)?\s*\n?([\s\S]*?)(?=\n[a-z_-]+:|$)/);
  return { description: desc ? desc[2].replace(/\s+/g, " ").trim() : "" };
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, ".claude-plugin"), { recursive: true });

// The core skills tell the agent to read the browser rules before browser work.
const skills = [...new Set([...core.skills, "protocol-browser-anti-stall"])].sort();
const dirNames = (d) => readdirSync(join(root, d)).filter((n) => statSync(join(root, d, n)).isDirectory());
const missing = [...new Set([
  ...dirNames("skills"),
  ...dirNames("skills-cursor"),
  ...readdirSync(join(root, "commands")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)),
])].filter((n) => !skills.includes(n));
for (const name of skills) {
  const src = join(root, "skills", name);
  if (!existsSync(join(src, "SKILL.md"))) throw new Error(`profiles.json core lists ${name}, but skills/${name}/SKILL.md is missing`);
  cpSync(src, join(out, "skills", name), { recursive: true });
  // Frontmatter keys only Verified organizations may ship (portal validation,
  // 2026-12-06: `agent` blocked). `context: fork` needs `agent`, so the pair
  // goes; the skill then runs inline, which is every host's default.
  const skillFile = join(out, "skills", name, "SKILL.md");
  const text = readFileSync(skillFile, "utf8").replace(/\r\n/g, "\n");
  const end = text.indexOf("\n---", 4);
  const front = text.slice(0, end).split("\n").filter((l) => !/^(agent|context|user-invocable):/.test(l)).join("\n");
  writeFileSync(skillFile, front + text.slice(end));
}
const agents = readdirSync(join(root, "agents")).filter((f) => f.endsWith(".md")).sort();
mkdirSync(join(out, "agents"), { recursive: true });
for (const f of agents) cpSync(join(root, "agents", f), join(out, "agents", f));
const textFiles = [...walkFiles(join(out, "skills")), ...walkFiles(join(out, "agents"))].filter((f) => f.endsWith(".md"));
for (const f of textFiles) writeFileSync(f, directoryText(relative(out, f).replace(/\\/g, "/"), readText(f), missing));
cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
cpSync(join(root, "assets", "logo.png"), join(out, ".claude-plugin", "icon.png"));

// "kenji core": the listing holds the core profile only, and the full pack's
// display name is already taken by an older listing.
const displayName = `${manifest.displayName.replace(/\s*skills$/i, "")} ${core.title.toLowerCase()}`;
const description =
  `The daily loop from the kenji skills pack: ${skills.length} skills to orient, plan, build, fix, review, test and ship, ` +
  `plus ${agents.length} subagents.`;
writeFileSync(
  join(out, ".claude-plugin", "plugin.json"),
  JSON.stringify(
    {
      name: manifest.name,
      displayName,
      description,
      version: pkg.version,
      author: { name: manifest.author.name, url: manifest.author.url },
      homepage: manifest.homepage,
      repository: manifest.repository,
      license: manifest.license,
      // The plugin collects nothing; its privacy statement is the README's Privacy section.
      privacyPolicyUrl: `${manifest.repository}/blob/${LISTING_BRANCH}/${LISTING_PATH}/README.md#privacy`,
      keywords: manifest.keywords.filter((k) => !/^(cursor|codex|gemini-cli|skills-sh|mcp)$/.test(k)),
    },
    null,
    2,
  ) + "\n",
);

// What the plugin can ask Claude to do, found in the text it ships rather than
// typed here: the README must disclose everything the plugin runs or sends.
const units = [
  ...skills.map((n) => ({ name: n, text: walkFiles(join(out, "skills", n)).filter((f) => !/[\\/]kenji[\\/]references[\\/]index\.md$/.test(f)).map(readText).join("\n") })), // the index only describes other skills
  ...agents.map((f) => ({ name: f.replace(/\.md$/, ""), text: readText(join(out, "agents", f)) })),
];
const actionLines = disclosure(units).map((a) => `- ${a.what}: ${a.users.map((u) => "`" + u + "`").join(", ")}`);

const rows = skills.map((n) => `| \`${n}\` | ${frontmatter(join(out, "skills", n, "SKILL.md")).description.replace(/\|/g, "\\|")} |`);
const agentRows = agents.map((f) => `| \`${f.replace(/\.md$/, "")}\` | ${frontmatter(join(out, "agents", f)).description.replace(/\|/g, "\\|")} |`);
writeFileSync(
  join(out, "README.md"),
  `# ${displayName}

${description}

You do not need to learn the names. Describe the job in your own words, for example "fix this bug and ship it" or "review my changes before the PR", and Claude loads the skill that fits. Type \`/kenji\` and the job if you want it to pick for you.

## What it runs and sends

This plugin is text only: skills (\`skills/\`) and subagent definitions (\`agents/\`). It has no hooks, no scripts and no MCP servers, and the plugin itself sends nothing anywhere. The skills ask Claude to read and edit your repository and run its own commands (tests, typecheck, build). Some skills and subagents can ask it to do more:

${actionLines.join("\n")}

Your Claude permission settings apply to each of these, as they do to anything else Claude runs.

## Skills

| Skill | What it does |
|:--|:--|
${rows.join("\n")}

## Subagents

| Subagent | What it does |
|:--|:--|
${agentRows.join("\n")}

## Privacy

This plugin collects no data, and kensaurus receives nothing from it: no telemetry, no analytics, no accounts. It is text that Claude reads. What you work on stays between you, Claude, and the services you choose to use, such as your git remote, npm, your database, or the sites a skill looks up. Those services' own privacy policies apply to them. Questions: ${manifest.author.email}.

## The full pack

This listing is the core set of a larger open-source pack. Source and docs: ${manifest.repository}.

Version ${pkg.version}. License: ${manifest.license}.
`,
);

// ---- limits ----
const problems = [];
let textBytes = 0;
let files = 0;
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    files++;
    const rel = relative(out, p).replace(/\\/g, "/");
    const ext = extname(e.name).toLowerCase();
    const size = statSync(p).size;
    if (IMAGE_EXT.has(ext)) continue;
    if (!TEXT_EXT.has(ext) && e.name !== "LICENSE") problems.push(`${rel}: file type not allowed for a non-Verified listing`);
    if (size >= MAX_FILE_BYTES) problems.push(`${rel}: ${size} bytes, limit ${MAX_FILE_BYTES}`);
    textBytes += size;
    if (ext === ".md") {
      // Links inside fenced code are examples (README templates), not links.
      const prose = readFileSync(p, "utf8").replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "");
      for (const m of prose.matchAll(/\]\(([^)\s]+)\)/g)) {
        const target = m[1];
        if (/^(https?:|mailto:|#)/.test(target)) continue;
        const resolved = join(dirname(p), target.split("#")[0]);
        if (relative(out, resolved).startsWith("..") || !existsSync(resolved)) problems.push(`${rel}: link ${target} does not resolve inside the plugin`);
      }
    }
  }
};
walk(out);
if (textBytes > MAX_TEXT_BYTES) problems.push(`text total ${textBytes} bytes, limit ${MAX_TEXT_BYTES}`);
for (const f of walkFiles(out).filter((x) => x.endsWith(".md"))) {
  const rel = relative(out, f).replace(/\\/g, "/");
  const text = readText(f);
  for (const n of namesIn(text, missing)) problems.push(`${rel}: names \`${n}\`, which this listing does not ship`);
  for (const l of launchers(text)) if (!l.local && !/^\d+\.\d+\.\d+$/.test(l.version)) problems.push(`${rel}:${l.line}: npx ${l.name} is neither pinned to an exact version nor local-only (npx --no)`);
  for (const u of unclassified(text)) problems.push(`${rel}: ${u} is not covered by the README's list; add it to ACTIONS or LOCAL_COMMANDS in scripts/lib/pack-scan.mjs`);
  if (/\b(Stop|Notification) hook\b|kenji-hooks|completion-gate/.test(text)) problems.push(`${rel}: describes a hook, and this listing ships none`);
  for (const m of text.matchAll(/`((?:[\w.-]+\/)*(?:references|scripts)\/[\w.-]+\.\w+)`/g)) {
    const skillDir = rel.startsWith("skills/") ? join(out, "skills", rel.split("/")[1]) : out;
    if (![skillDir, dirname(f), join(out, "skills")].some((d) => existsSync(join(d, m[1])))) problems.push(`${rel}: names the file ${m[1]}, which is not in the plugin`);
  }
}
const readme = readText(join(out, "README.md"));
for (const line of actionLines) if (!readme.includes(line)) problems.push(`README.md: missing from "What it runs and sends": ${line}`);
if (files > MAX_FILES) problems.push(`${files} files, limit ${MAX_FILES}`);

// The official validator. It covers part of what the directory checks.
let validated = "claude CLI not found, so `claude plugin validate` did not run";
try {
  execSync("claude --version", { stdio: "ignore" });
  try {
    execSync(`claude plugin validate --profile directory --strict "${out}"`, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
    validated = "claude plugin validate passed";
  } catch (err) {
    problems.push(`claude plugin validate --profile directory --strict failed:\n${err.stdout ?? ""}${err.stderr ?? ""}`);
  }
} catch {
  if (args.includes("--validate")) problems.push(validated);
}

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log(`✓ ${checkOnly ? "directory plugin fits" : `built ${relative(root, out)}`}: ${skills.length} skills, ${agents.length} agents, ${files} files, ${(textBytes / 1024).toFixed(0)} KiB of text (limit ${MAX_TEXT_BYTES / 1024}); ${validated}.`);
if (checkOnly) rmSync(dirname(out), { recursive: true, force: true });
