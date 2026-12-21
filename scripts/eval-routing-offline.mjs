#!/usr/bin/env node
/**
 * Offline routing benchmark: which description text puts the right skill first?
 *
 * Ranks every model-invocable skill in skills/ against each evals/route-* prompt
 * with BM25 (bin/skill-router.mjs), once per representation of the skill text,
 * and prints how often the expected skill (from the case's fires grader) comes
 * first and in the top three, with the characters each representation costs.
 *
 * This is a text-ranking experiment. It is free and repeatable, and it moves
 * when description text moves, but it is not how a model routes: confirm a
 * change with `claude plugin eval` (evals/README.md) before claiming a gain.
 *
 *   node scripts/eval-routing-offline.mjs            # table
 *   node scripts/eval-routing-offline.mjs --misses   # plus each miss
 *   node scripts/eval-routing-offline.mjs --check    # fail if the /kenji index loses ground
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bm25, readSkills, representation } from "../bin/skill-router.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const evalsDir = join(repoRoot, "evals");

// Ratchet for the text the /kenji router index carries (representation
// "index"). Measured 2026-12-21 on the 16 route cases; raise it when the index
// gets better, never lower it to pass.
const INDEX_FLOOR = { top1: 10, top3: 12 };

const REPRESENTATIONS = [
  ["names", "Skill names only"],
  ["summary", "Summaries (docs/SKILLS.md before 2.17.0)"],
  ["triggers", "Trigger phrases only"],
  ["full", "Full descriptions"],
  ["discovery", "Descriptions without routing sentences"],
  ["index", "/kenji index line (summary + asked-as phrases)"],
];

function loadCases() {
  const cases = [];
  for (const dir of readdirSync(evalsDir).filter((d) => d.startsWith("route-")).sort()) {
    const promptFile = join(evalsDir, dir, "prompt.md");
    const graderFile = join(evalsDir, dir, "graders", "fires.md");
    if (!existsSync(promptFile) || !existsSync(graderFile)) continue;
    const prompt = readFileSync(promptFile, "utf8").replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
    const match = readFileSync(graderFile, "utf8").match(/\)\?([\w-]+)"/);
    if (!match) throw new Error(`${graderFile}: cannot read the expected skill from input_match`);
    cases.push({ name: dir, prompt, expected: match[1], heldOut: /-\d+$/.test(dir) });
  }
  return cases;
}

const skills = readSkills(join(repoRoot, "skills")).filter((s) => !s.userOnly);
const names = skills.map((s) => s.name);
const cases = loadCases();
for (const c of cases) {
  if (!names.includes(c.expected)) throw new Error(`${c.name}: expected skill ${c.expected} is not model-invocable in skills/`);
}

const results = REPRESENTATIONS.map(([kind, label]) => {
  const docs = skills.map((s) => ({ id: s.name, text: representation(kind, s, names) }));
  const rank = bm25(docs);
  let top1 = 0, top3 = 0, heldOut1 = 0;
  const misses = [];
  for (const c of cases) {
    const ranked = rank(c.prompt).map((r) => r.id);
    const at = ranked.indexOf(c.expected);
    if (at === 0) { top1++; if (c.heldOut) heldOut1++; }
    if (at >= 0 && at < 3) top3++;
    if (at !== 0) misses.push(`${c.name}: expected ${c.expected} (rank ${at + 1}), got ${ranked.slice(0, 3).join(", ")}`);
  }
  const chars = docs.reduce((n, d) => n + d.text.length, 0);
  return { kind, label, top1, top3, heldOut1, chars, misses };
});

const heldOutTotal = cases.filter((c) => c.heldOut).length;
console.log(`Offline routing: ${skills.length} model-invocable skills, ${cases.length} route cases (${heldOutTotal} held-out rewordings), BM25.\n`);
console.log("| Representation | First | Top 3 | Held-out first | Characters |");
console.log("|:--|--:|--:|--:|--:|");
for (const r of results) {
  console.log(`| ${r.label} | ${r.top1}/${cases.length} | ${r.top3}/${cases.length} | ${r.heldOut1}/${heldOutTotal} | ${r.chars.toLocaleString("en-US")} |`);
}
if (process.argv.includes("--misses")) {
  for (const r of results) {
    console.log(`\n${r.label}:`);
    for (const m of r.misses) console.log(`  - ${m}`);
  }
}

if (process.argv.includes("--check")) {
  const index = results.find((r) => r.kind === "index");
  const low = Object.entries(INDEX_FLOOR).filter(([k, floor]) => index[k] < floor);
  if (low.length) {
    console.error(`\n✗ The /kenji index ranks fewer route cases right than before: ${low.map(([k, f]) => `${k} ${index[k]} < ${f}`).join(", ")}.`);
    console.error("  Run with --misses to see which. Fix the description, not the floor.");
    process.exit(1);
  }
  console.log(`\n✓ /kenji index at or above its floor (first ${INDEX_FLOOR.top1}, top 3 ${INDEX_FLOOR.top3}).`);
}
