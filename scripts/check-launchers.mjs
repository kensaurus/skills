#!/usr/bin/env node
/**
 * FILE: check-launchers.mjs
 * PURPOSE: Two checks on what the pack's text tells an agent to run.
 *   1. npx: every call is at the version in PINS, local-only (`npx --no`), or
 *      one of the installers in NEWEST (lib/pack-scan.mjs says why).
 *   2. docs/REFERENCE.md lists what the skills can ask an agent to run, between
 *      the ACTIONS markers. The list is written from the text, never by hand.
 *
 * USAGE:
 *   node scripts/check-launchers.mjs          # verify; exit 1 on a problem
 *   node scripts/check-launchers.mjs --fix    # rewrite the calls and the list
 */
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { disclosure, launchers, LOCAL_ONLY, NEWEST, PINS, readText, walkFiles } from "./lib/pack-scan.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fix = process.argv.includes("--fix");
const problems = [];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const files = ["skills", "skills-cursor", "commands", "commands-portable", "agents", "rules", "mcp", "docs"]
  .flatMap((d) => walkFiles(join(root, d)))
  .filter((f) => /\.(md|mdc|toml|mjs)$/.test(f) && !/[\\/](articles|adr|plan-audits)[\\/]/.test(f));
for (const file of files) {
  const before = readText(file);
  let text = before;
  if (fix) {
    for (const [name, version] of Object.entries(PINS)) {
      text = text.replace(new RegExp(`(\\bnpx (?:-{1,2}[a-z-]+ )*)${escapeRe(name)}(@[\\w.^~-]*[\\w])?(?![\\w/-])`, "g"), `$1${name}@${version}`);
    }
    for (const name of LOCAL_ONLY) text = text.replace(new RegExp(`\\bnpx ${name}(?![\\w@/-])`, "g"), `npx --no ${name}`);
    if (text !== before) writeFileSync(file, text);
  }
  const rel = relative(root, file).replace(/\\/g, "/");
  for (const l of launchers(text)) {
    if (l.local || NEWEST.has(l.name)) continue;
    if (l.name in PINS ? l.version !== PINS[l.name] : !/^\d+\.\d+\.\d+$/.test(l.version)) {
      problems.push(`${rel}:${l.line}: npx ${l.name}${l.version ? `@${l.version}` : ""} is not pinned. ${l.name in PINS || LOCAL_ONLY.has(l.name) ? "Run: npm run fix:launchers" : "Add it to PINS or LOCAL_ONLY in scripts/lib/pack-scan.mjs"}`);
    }
  }
}

const unit = (dir) => readdirSync(join(root, dir)).filter((n) => statSync(join(root, dir, n)).isDirectory())
  .map((n) => ({ name: n, text: walkFiles(join(root, dir, n)).filter((f) => f.endsWith(".md")).map(readText).join("\n") }));
const agents = walkFiles(join(root, "agents")).map((f) => ({ name: "agent", text: readText(f) }));
const START = "<!-- ACTIONS:START (npm run fix:launchers writes this list) -->";
const END = "<!-- ACTIONS:END -->";
const list = disclosure([...unit("skills"), ...agents]).map((a) => `- ${a.what} (${a.users.length})`).join("\n");
const refPath = join(root, "docs", "REFERENCE.md");
const ref = existsSync(refPath) ? readText(refPath) : "";
const s = ref.indexOf(START);
const e = ref.indexOf(END);
if (s === -1 || e === -1) problems.push("docs/REFERENCE.md: the ACTIONS markers are missing");
else {
  const next = `${ref.slice(0, s)}${START}\n${list}\n${ref.slice(e)}`;
  if (next !== ref) {
    if (fix) writeFileSync(refPath, next);
    else problems.push("docs/REFERENCE.md: the list of what the skills run is out of date. Run: npm run fix:launchers");
  }
}

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log(`✓ npx calls are pinned or local-only, and docs/REFERENCE.md lists what the skills run (${files.length} files).`);
