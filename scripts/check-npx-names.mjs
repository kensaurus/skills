#!/usr/bin/env node
/**
 * FILE: check-npx-names.mjs
 * PURPOSE: Every package an `npx` call in the shipped text would download must
 * be one we looked up on npm. The check runs offline against
 * scripts/data/npx-packages.json; --refresh asks the registry and rewrites it.
 * A command the project has to have installed itself (LOCAL_ONLY) is called as
 * `npx --no <name>`, which never downloads.
 *
 * USAGE:
 *   node scripts/check-npx-names.mjs            # offline; exit 1 on a problem
 *   node scripts/check-npx-names.mjs --refresh  # needs the network
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { LOCAL_ONLY, launchers, readText, walkFiles } from "./lib/pack-scan.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const listPath = join(root, "scripts", "data", "npx-packages.json");
const refresh = process.argv.includes("--refresh");

const files = [
  ...["skills", "skills-cursor", "commands", "commands-portable", "agents", "rules", "hooks", "mcp", "docs"].flatMap((d) => walkFiles(join(root, d))),
  join(root, "README.md"),
  join(root, "llms.txt"),
  join(root, ".mcp.json"),
].filter((f) => /\.(md|mdc|txt|toml|json|template|mjs|js|sh|ya?ml|cmd)$/.test(f));

const problems = [];
const used = new Map();
for (const f of files) {
  const rel = relative(root, f).replace(/\\/g, "/");
  for (const l of launchers(readText(f))) {
    if (l.local) {
      if (!LOCAL_ONLY.has(l.name)) problems.push(`${rel}:${l.line}: npx --no ${l.name}: add ${l.name} to LOCAL_ONLY in scripts/lib/pack-scan.mjs`);
    } else if (LOCAL_ONLY.has(l.name)) problems.push(`${rel}:${l.line}: write npx --no ${l.name}; the plain form can download an unrelated package`);
    else if (!used.has(l.name)) used.set(l.name, `${rel}:${l.line}`);
  }
}

if (refresh) {
  const packages = [];
  for (const name of [...used.keys()].sort()) {
    const res = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2F")}`, { method: "HEAD" });
    if (res.ok) packages.push(name);
    else if (res.status === 404) problems.push(`${used.get(name)}: npm has no package named ${name}`);
    else throw new Error(`registry answered ${res.status} for ${name}; try again`);
  }
  mkdirSync(dirname(listPath), { recursive: true });
  writeFileSync(listPath, JSON.stringify({ checked: new Date().toISOString().slice(0, 10), packages }, null, 2) + "\n");
} else {
  const known = new Set(JSON.parse(readFileSync(listPath, "utf8")).packages);
  for (const [name, at] of used) if (!known.has(name)) problems.push(`${at}: npx ${name} is not in scripts/data/npx-packages.json. Check the name, then run: npm run refresh:npx-names`);
}

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log(`✓ npx package names: ${used.size} looked up on npm, the rest local-only (${files.length} files).`);
