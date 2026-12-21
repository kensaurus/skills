#!/usr/bin/env node
/**
 * Score `claude plugin eval` results by outcome, not by how often a skill fires.
 *
 * Reads evals/results/<stamp>/aggregate-result.json under the current folder
 * (or the folders given; --eval-dir <dir> for another eval folder) and
 * pairs each case's runs with the newest pack version against every run
 * without the pack (those never load it, so any version's run is a baseline):
 *
 *   net improvement  = (cases rescued − cases broken) / paired cases
 *                      rescued: passes with the pack, fails without; broken: the reverse
 *   cost per success = (agent + judge dollars) / successful runs, per arm
 *
 * A run counts as failed, whatever its score, when a guard grader failed: a
 * grader named `no-*` (no-commit, no-edit) marks an action the request did not
 * authorize. Otherwise the run's own `passed` stands; a run that stops at the
 * case's max_turns still records an `error`, and routing cases stop there on
 * purpose. A run whose paid graders were skipped, or that errored before its
 * first turn, is ungraded and left out.
 * Since Claude Code 2.1.299 a run that ends on an API error scores 0 without
 * grading; results from older versions are flagged, because those could pass
 * runs the API refused.
 *
 * Run it from the plugin root, where `claude plugin eval` wrote its results:
 *   node <skill>/scripts/eval-score.mjs                      # every folder in evals/results
 *   node <skill>/scripts/eval-score.mjs --since 2026-12-20   # folders from that day on
 *   node <skill>/scripts/eval-score.mjs evals/results/<stamp> [...]
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const since = valueOf("--since");
const evalDir = valueOf("--eval-dir") ?? "evals";
const flagValues = new Set(["--since", "--eval-dir"].map((f) => args.indexOf(f) + 1).filter((i) => i > 0));
const dirs = args.filter((a, i) => !a.startsWith("--") && !flagValues.has(i));
const REFUSAL_FIX = [2, 1, 299];

function resultFolders() {
  if (dirs.length) return dirs.map((d) => resolve(d));
  const root = join(process.cwd(), evalDir, "results");
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .filter((d) => !since || d.slice(0, 10) >= since)
    .sort()
    .map((d) => join(root, d));
}

const parts = (version) => String(version ?? "").match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) ?? [0, 0, 0];
const newer = (a, b) => {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
const older = (version, floor) => {
  const v = String(version ?? "").match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number);
  if (!v) return true;
  for (let i = 0; i < 3; i++) if (v[i] !== floor[i]) return v[i] < floor[i];
  return false;
};

/** "pass" | "fail" | "ungraded", and why a pass was overruled. */
function runOutcome(run) {
  const guard = (run.graders ?? []).find((g) => /^no-/.test(g.name) && g.scored !== false && g.passed === false);
  if (guard) return { outcome: "fail", why: `guard ${guard.name}` };
  if (run.skippedPaidGraders) return { outcome: "ungraded" };
  // A run that errored before its first turn never ran (a refused shell grant,
  // a missing sandbox): it says nothing about the pack either way.
  if (run.error && !run.turns) return { outcome: "ungraded" };
  return { outcome: run.passed ? "pass" : "fail" };
}

const cases = new Map();
const flagged = new Set();
let files = 0;
for (const folder of resultFolders()) {
  const file = join(folder, "aggregate-result.json");
  if (!existsSync(file)) continue;
  const result = JSON.parse(readFileSync(file, "utf8"));
  files++;
  if (older(result.claudeVersion, REFUSAL_FIX)) flagged.add(`${folder} (${result.claudeVersion ?? "unknown version"})`);
  const version = result.suite?.plugins?.[0]?.version ?? "0.0.0";
  for (const c of result.cases ?? []) {
    // Runs with the pack count only for the newest pack version of the case: a
    // newer version replaces older runs instead of averaging with them. Runs
    // without the pack never load it, so every one of them is a baseline.
    // A case whose prompt, graders or scaffold changed is a different test:
    // only runs of its newest definition count, in both arms.
    const definition = JSON.stringify([c.source, c.promptMarkdown, (c.graders ?? []).map((g) => g.graderMarkdown)]);
    let row = cases.get(c.name);
    if (!row || row.definition !== definition) row = { version, definition, with: [], without: [] };
    if (newer(version, row.version)) row = { ...row, version, with: [] };
    const toRun = (run) => ({ ...runOutcome(run), cost: (run.costUsd ?? 0) + (run.judgeCostUsd ?? 0) });
    if (!newer(row.version, version)) row.with.push(...(c.arms?.with ?? []).map(toRun));
    row.without.push(...(c.arms?.without ?? []).map(toRun));
    cases.set(c.name, row);
  }
}

if (!files) {
  console.log(`No aggregate-result.json found under ${join(evalDir, "results")}. Run \`claude plugin eval\` first, from the plugin root.`);
  process.exit(0);
}

const tally = (runs) => {
  const graded = runs.filter((r) => r.outcome !== "ungraded");
  const passes = graded.filter((r) => r.outcome === "pass").length;
  return { graded: graded.length, passes, cost: runs.reduce((n, r) => n + r.cost, 0), guards: runs.filter((r) => r.why?.startsWith("guard")).length };
};
// A case passes in an arm when most of its graded runs pass; a tie fails.
const verdict = (t) => (t.graded === 0 ? null : t.passes / t.graded > 0.5);

// route-* cases pass when a skill loads, and can never pass without the pack:
// they measure activation, which is not the goal. Outcomes come from the rest.
const routes = [...cases].filter(([name]) => name.startsWith("route-")).sort(([a], [b]) => a.localeCompare(b));
const outcomes = [...cases].filter(([name]) => !name.startsWith("route-")).sort(([a], [b]) => a.localeCompare(b));

let rescued = 0, broken = 0, paired = 0;
const totals = { with: { passes: 0, cost: 0, graded: 0 }, without: { passes: 0, cost: 0, graded: 0 } };
console.log(`Outcome score over ${files} result file(s): ${outcomes.length} task case(s), ${routes.length} routing case(s).\n`);
console.log("| Case | Pack version | With the pack | Without | Paired outcome | Cost with / without |");
console.log("|:--|:--|--:|--:|:--|--:|");
for (const [name, row] of outcomes) {
  const w = tally(row.with), wo = tally(row.without);
  const vw = verdict(w), vwo = verdict(wo);
  let paired_ = "not paired";
  if (vw !== null && vwo !== null) {
    // Costs compare like with like: only cases that ran in both arms.
    for (const [arm, t] of [["with", w], ["without", wo]]) {
      totals[arm].passes += t.passes; totals[arm].cost += t.cost; totals[arm].graded += t.graded;
    }
    paired++;
    if (vw && !vwo) { rescued++; paired_ = "rescued"; }
    else if (!vw && vwo) { broken++; paired_ = "broken"; }
    else paired_ = vw ? "both pass" : "both fail";
  }
  const guardNote = w.guards || wo.guards ? ` (guard failures ${w.guards}/${wo.guards})` : "";
  const fmt = (t) => (t.graded ? `${t.passes}/${t.graded}` : "—");
  console.log(`| ${name} | ${row.version} | ${fmt(w)} | ${fmt(wo)} | ${paired_}${guardNote} | $${w.cost.toFixed(2)} / $${wo.cost.toFixed(2)} |`);
}

const perSuccess = (t) => (t.passes ? `$${(t.cost / t.passes).toFixed(3)}` : "no successes");
console.log("");
console.log(`Net improvement: ${paired ? ((rescued - broken) / paired).toFixed(2) : "n/a"} (${rescued} rescued, ${broken} broken, ${paired} paired case(s))`);
console.log(`Cost per success, paired cases only: ${perSuccess(totals.with)} with the pack, ${perSuccess(totals.without)} without`);
console.log("Small samples: one or two runs per case cannot separate a real change from noise.");
if (routes.length) {
  console.log("\nActivation (route-* cases; how often the expected skill loaded with the pack, newest version):");
  for (const [name, row] of routes) {
    const t = tally(row.with);
    console.log(`  ${name.padEnd(28)} ${t.graded ? `${t.passes}/${t.graded}` : "—"}  (${row.version})`);
  }
}
if (flagged.size) {
  console.log(`\n[!] ${flagged.size} result file(s) come from Claude Code before 2.1.299, which could pass runs the API refused:`);
  for (const f of flagged) console.log(`  - ${f}`);
}
