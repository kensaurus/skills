#!/usr/bin/env node
/**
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
 *   node scripts/build-directory-plugin.mjs --check      # build to a temp dir and enforce the limits only
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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
  const desc = m[1].match(/^description:\s*(>-?|\|-?)?\s*\n?([\s\S]*?)(?=\n[a-z_-]+:|$)/m);
  return { description: desc ? desc[2].replace(/\s+/g, " ").trim() : "" };
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, ".claude-plugin"), { recursive: true });

const skills = [...core.skills].sort();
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
  const front = text.slice(0, end).split("\n").filter((l) => !/^(agent|context):/.test(l)).join("\n");
  writeFileSync(skillFile, front + text.slice(end));
}
const agents = readdirSync(join(root, "agents")).filter((f) => f.endsWith(".md")).sort();
mkdirSync(join(out, "agents"), { recursive: true });
for (const f of agents) cpSync(join(root, "agents", f), join(out, "agents", f));
cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
cpSync(join(root, "assets", "logo.png"), join(out, ".claude-plugin", "icon.png"));

// "kenji core": the listing holds the core profile only, and the full pack's
// display name is already taken by an older listing.
const displayName = `${manifest.displayName.replace(/\s*skills$/i, "")} ${core.title.toLowerCase()}`;
const description =
  `The daily loop from the kenji skills pack: ${skills.length} playbooks to orient, plan, build, fix, review, test and ship, ` +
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

// What the playbooks can ask Claude to do, found in their text rather than
// typed here: the README must disclose everything the plugin runs or sends.
const ACTIONS = [
  ["run `git push`", /\bgit push\b/],
  ["run `npm publish`", /\bnpm publish\b/],
  ["call deployed URLs with `curl`", /\bcurl\b/],
  ["look up current docs (WebFetch, or the Context7 and Firecrawl MCP servers if you connected them)", /WebFetch|context7|firecrawl/i],
];
const actionLines = ACTIONS.map(([what, re]) => {
  const users = skills.filter((s) => re.test(readFileSync(join(root, "skills", s, "SKILL.md"), "utf8")));
  return users.length ? `- ${what}: ${users.map((u) => "`" + u + "`").join(", ")}` : null;
}).filter(Boolean);

const rows = skills.map((n) => `| \`${n}\` | ${frontmatter(join(root, "skills", n, "SKILL.md")).description.replace(/\|/g, "\\|")} |`);
const agentRows = agents.map((f) => `| \`${f.replace(/\.md$/, "")}\` | ${frontmatter(join(root, "agents", f)).description.replace(/\|/g, "\\|")} |`);
writeFileSync(
  join(out, "README.md"),
  `# ${displayName}

${description}

You do not need to learn the names. Describe the job in your own words, for example "fix this bug and ship it" or "review my changes before the PR", and Claude loads the playbook that fits. Type \`/kenji\` and the job if you want it to pick for you.

## What it runs and sends

This plugin is text only: playbooks (\`skills/\`) and subagent definitions (\`agents/\`). It has no hooks, no scripts and no MCP servers, and the plugin itself sends nothing anywhere. The playbooks ask Claude to run your repository's own commands (tests, typecheck, build), and some ask it to do more:

${actionLines.join("\n")}

Your Claude permission settings apply to each of these, as they do to anything else Claude runs.

## Playbooks

| Playbook | What it does |
|:--|:--|
${rows.join("\n")}

## Subagents

| Subagent | What it does |
|:--|:--|
${agentRows.join("\n")}

## Privacy

This plugin collects no data, and kensaurus receives nothing from it: no telemetry, no analytics, no accounts. It is text that Claude reads. What you work on stays between you, Claude, and the services you choose to use, such as your git remote, npm, or the sites a playbook looks up. Those services' own privacy policies apply to them. Questions: ${manifest.author.email}.

## The full pack

This listing is the core set. The full pack (${pkg.description.match(/\d+ agent skills/)?.[0] ?? "every skill"}, slash commands, an opt-in completion hook, Cursor, Codex CLI and Gemini CLI support) installs with \`npx ${pkg.name} --auto\`. Source and docs: ${manifest.repository}.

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
if (files > MAX_FILES) problems.push(`${files} files, limit ${MAX_FILES}`);

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log(`✓ ${checkOnly ? "directory plugin fits" : `built ${relative(root, out)}`}: ${skills.length} skills, ${agents.length} agents, ${files} files, ${(textBytes / 1024).toFixed(0)} KiB of text (limit ${MAX_TEXT_BYTES / 1024}).`);
if (checkOnly) rmSync(dirname(out), { recursive: true, force: true });
