#!/usr/bin/env node
/**
 * Living-doc facts that the count/MCP-pin ratchets do not cover.
 *
 *   node scripts/check-docs-facts.mjs
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function read(rel) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    errors.push(`missing file: ${rel}`);
    return "";
  }
  return readFileSync(path, "utf8");
}

const pkg = JSON.parse(read("package.json"));
const version = pkg.version;
const essential = JSON.parse(read("mcp/mcp.json.template"));
const essentialServers = Object.keys(essential.mcpServers || {});

const readme = read("README.md");
const reference = read("docs/REFERENCE.md");
const security = read("SECURITY.md");
const promotion = read("docs/PROMOTION.md");
const publishing = read("docs/PUBLISHING.md");
const gettingStarted = read("docs/GETTING-STARTED.md");
const planLoops = read("docs/PLAN-LOOPS.md");

// Every manifest that carries a version must match package.json: a stale one
// pins plugin users to an old release.
for (const [rel, pick] of [
  ["plugin.json", (j) => j.version],
  ["gemini-extension.json", (j) => j.version],
  [".claude-plugin/plugin.json", (j) => j.version],
  [".claude-plugin/marketplace.json", (j) => j.metadata?.version],
  [".cursor-plugin/plugin.json", (j) => j.version],
  ["plugins/kenji-starter/.claude-plugin/plugin.json", (j) => j.version],
]) {
  const text = read(rel);
  if (!text) continue;
  const found = pick(JSON.parse(text));
  if (found !== version) errors.push(`${rel}: version ${found} does not match package.json ${version}`);
}

// The chat app refuses a whole plugin that has a top-level bin/ folder, and
// ignores hooks, so the starter plugin holds text only (ADR-0026).
for (const name of existsSync(join(root, "plugins/kenji-starter")) ? readdirSync(join(root, "plugins/kenji-starter")) : []) {
  if (![".claude-plugin", "skills", "LICENSE"].includes(name)) errors.push(`plugins/kenji-starter/${name}: the starter plugin holds skills only`);
}

// The installer rejects options it does not know, so every option the docs show
// after the package name has to be one it has.
{
  const source = read("bin/install.mjs");
  const known = new Set(["BOOLEAN_FLAGS", "VALUE_FLAGS", "OPTIONAL_VALUE_FLAGS"].flatMap((n) =>
    [...(source.match(new RegExp(`^const ${n} = \\[([\\s\\S]*?)\\];`, "m"))?.[1] ?? "").matchAll(/'([a-z-]+)'/g)].map((m) => m[1])));
  if (known.size < 10) errors.push("bin/install.mjs: could not read the option lists");
  const under = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? under(`${dir}/${e.name}`) : /\.(md|mdc|sh|ya?ml)$/.test(e.name) ? [`${dir}/${e.name}`] : []);
  const pages = ["README.md", "AGENTS.md", "llms.txt", "site/index.html", "package.json", "install.sh",
    ...["docs", "skills", "skills-cursor", "commands", "rules", "agents", "shell-aliases", ".github"].flatMap(under)];
  for (const rel of pages) {
    for (const call of read(rel).matchAll(/(?:npx(?: -y)? @kensaurus\/skills(?:@[\w.-]+)?|node (?:\.\/)?bin\/install\.mjs|\.\/install\.sh)((?: +[^\s`<|#]+)*)/g)) {
      for (const flag of call[1].matchAll(/(?:^| )--([a-z-]+)/g)) {
        if (!known.has(flag[1])) errors.push(`${rel}: shows --${flag[1]}, which bin/install.mjs does not have`);
      }
    }
  }

  // Without a version, npx can run an old copy from its cache, and releases
  // before 2.22.1 could delete a user's own skill on --uninstall. Decision
  // records and articles keep the words they were written with.
  for (const rel of [...pages, "bin/install.mjs"]) {
    if (/^docs\/(adr|articles|examples)\//.test(rel)) continue;
    for (const line of read(rel).split("\n")) {
      if (/npx(?: -y)? @kensaurus\/skills(?![@\w-])/.test(line) && !line.includes("without @latest")) {
        errors.push(`${rel}: names npx @kensaurus/skills without @latest: ${line.trim().slice(0, 80)}`);
      }
    }
  }
}

// A marker left for a number that was not known yet must not ship.
for (const rel of ["README.md", "CHANGELOG.md", "site/index.html", ...readdirSync(join(root, "docs"), { recursive: true }).map((f) => `docs/${f}`.replace(/\\/g, "/")).filter((f) => f.endsWith(".md"))]) {
  for (const m of read(rel).matchAll(/@@[A-Z]+@@/g)) errors.push(`${rel}: unfinished marker ${m[0]}`);
}

// The README profile table states a skill count per profile; it must match
// profiles.json, which is what the installer reads.
const profilesText = read("profiles.json");
if (profilesText) {
  for (const [name, profile] of Object.entries(JSON.parse(profilesText).profiles ?? {})) {
    const row = readme.match(new RegExp("^\\| `" + name + "` \\| (\\d+) \\|", "m"));
    if (!row) errors.push(`README.md: profile table has no row for \`${name}\``);
    else if (Number(row[1]) !== profile.skills.length) {
      errors.push(`README.md: profile \`${name}\` says ${row[1]} skills; profiles.json has ${profile.skills.length}`);
    }
  }
}

if (security.includes("npm run prepare")) {
  errors.push("SECURITY.md: must not tell contributors to run `npm run prepare`");
}

for (const forbidden of ["Sequential Thinking", "Playwright"]) {
  const essentialBlock = reference.match(/\| Essential \|([^|]+)\|/);
  if (essentialBlock && essentialBlock[1].includes(forbidden)) {
    errors.push(`docs/REFERENCE.md: Essential MCP row must not list ${forbidden}`);
  }
}

if (!essentialServers.includes("firecrawl") || essentialServers.length !== 3) {
  errors.push(
    `mcp/mcp.json.template: expected 3 essential servers (firecrawl, context7, supabase); got ${essentialServers.join(", ")}`,
  );
}

if (!reference.includes("essential 3") && !reference.includes("Essential | Firecrawl, Context7, Supabase")) {
  errors.push("docs/REFERENCE.md: essential MCP copy must describe the 3-server template");
}

if (/\b128\b/.test(promotion) && /I packaged 128|I built 128|collection of 128/.test(promotion)) {
  errors.push("docs/PROMOTION.md: leftover 128 skill-count in launch copy");
}

if (publishing.includes("v1.4.2")) {
  errors.push("docs/PUBLISHING.md: must not use hardcoded v1.4.2 as the release example");
}

const promoPinned = promotion.match(/@kensaurus\/skills@(\d+\.\d+\.\d+)/);
if (promoPinned && promoPinned[1] !== version) {
  errors.push(
    `docs/PROMOTION.md: published version @${promoPinned[1]} does not match package.json ${version}`,
  );
}

if (gettingStarted.includes("#also-by-kensaurus")) {
  errors.push("docs/GETTING-STARTED.md: dead heading #also-by-kensaurus");
}

if (planLoops.includes("#skill-chaining----improve--iterate-any-repo")) {
  errors.push("docs/PLAN-LOOPS.md: dead README heading #skill-chaining----improve--iterate-any-repo");
}

if (gettingStarted.includes("#more-from-kensaurus") && !/^## More from KENSAURUS/m.test(readme)) {
  errors.push("README.md: missing ## More from KENSAURUS (GETTING-STARTED links to it)");
}

// Repo-local Cursor rules are mirrors of rules/. They load for every Cursor
// session in this repo, so a fork means the pack's own agents run on stale rules.
const localRules = join(root, ".cursor", "rules");
for (const name of existsSync(localRules) ? readdirSync(localRules) : []) {
  if (!name.endsWith(".mdc")) continue;
  if (!existsSync(join(root, "rules", name))) {
    errors.push(`.cursor/rules/${name}: no rules/${name} to mirror — delete it or add the canonical file`);
    continue;
  }
  if (read(`.cursor/rules/${name}`) !== read(`rules/${name}`)) {
    errors.push(`.cursor/rules/${name} differs from rules/${name} — copy rules/${name} over it (mirror, not fork)`);
  }
}

// One model plans and executes at different effort levels. Fail if the retired
// two-model framing returns to the living docs; CHANGELOG keeps the history.
for (const [label, text] of [["README.md", readme], ["docs/PLAN-LOOPS.md", planLoops], ["docs/GETTING-STARTED.md", gettingStarted]]) {
  const m = text.match(/execute with Composer 2\.5|fast implementation model|Composer 2\.5/i);
  if (m) errors.push(`${label}: retired two-model framing '${m[0]}' — describe effort routing (plan at high, execute at medium, judge fresh at high)`);
}

if (errors.length) {
  console.error("✗ Docs facts check failed:");
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}

console.log(`✓ Docs facts match package ${version} and essential MCP ${essentialServers.join(", ")}.`);
