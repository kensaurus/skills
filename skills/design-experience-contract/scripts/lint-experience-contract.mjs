#!/usr/bin/env node
/**
 * FILE: lint-experience-contract.mjs
 * PURPOSE: Check that an experience contract is complete enough to build from.
 *   - every required top-level section is present: intent, expectation,
 *     continuity, reality, failures, absence, language, others, seams, repair
 *     (a section may hold a sentence saying why it does not apply);
 *   - `reality.displays` lists every number, status or success word the action
 *     changes, and each row names what is shown (`shows`) and its single
 *     source of truth (`source_of_truth`). Write `displays: "n/a: <reason>"`
 *     when the action shows nothing.
 *
 *   - nothing is left unfilled: no `<placeholder>` value, no open choice such as
 *     `retry | reauth`, all four absence states, at least one obligation.
 *     A Markdown fence opened with ```yaml template is a blank template: only its
 *     shape is checked, and the output says so.
 *
 *   No dependencies: it reads the YAML subset the template uses (block maps,
 *   block lists, `- { key: value }` flow rows). A Markdown file is linted per
 *   ```yaml block that holds `contract_version:`.
 *
 * USAGE (from the project root):
 *   node <skill dir>/scripts/lint-experience-contract.mjs experience-contracts/*.yaml
 *   node <skill dir>/scripts/lint-experience-contract.mjs --self-test
 *   Exit 1 when a contract fails, 2 on bad usage.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const REQUIRED = ["intent", "expectation", "continuity", "reality", "failures", "absence", "language", "others", "seams", "repair"];

/** Drop a `#` comment that is outside quotes. */
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote && line[i - 1] !== "\\") quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).replace(/\s+$/, "");
  }
  return line.replace(/\s+$/, "");
}

const indentOf = (l) => l.match(/^ */)[0].length;
const unquote = (v) => v.trim().replace(/^(["'])([\s\S]*)\1$/, "$2").trim();

/** Split `a: "x, y", b: z` on commas outside quotes and braces. */
function flowPairs(inner) {
  const parts = [];
  let depth = 0, quote = null, cur = "";
  for (const c of inner) {
    if (quote) { cur += c; if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    if (c === "{" || c === "[") depth++;
    if (c === "}" || c === "]") depth--;
    if (c === "," && depth === 0) { parts.push(cur); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  const out = {};
  for (const p of parts) {
    const m = p.match(/^\s*([\w-]+)\s*:\s*([\s\S]*)$/);
    if (m) out[m[1]] = unquote(m[2]);
  }
  return out;
}

const ABSENCE = ["not_loaded", "empty", "failed", "forbidden"];
const CHOICES = ["relation", "recovery", "level", "preferred_path", "visibility"];

/** What a copied template still leaves open. `lines` have no comments; `top` maps section to { line, rest }. */
function lintFilled(lines, top) {
  const problems = [];
  const sectionLines = (key) => {
    const at = top.get(key);
    if (!at) return [];
    const n = lines.slice(at.line + 1).findIndex((l) => l.trim() && indentOf(l) === 0 && !l.startsWith("-"));
    return lines.slice(at.line + 1, n === -1 ? lines.length : at.line + 1 + n);
  };
  // Only a value that is nothing but `<...>` counts: a finished message may hold `<reason>`.
  const HOLE = String.raw`["']?(?:<[^<>]+>[.\s]*)+["']?`;
  const isOpen = [
    new RegExp(String.raw`^\s*(?:-\s+)?(?:[\w-]+\s*:\s*)?${HOLE}\s*$`),
    new RegExp(String.raw`^\s*<[^<>]+>\s*:`),
    new RegExp(String.raw`[{,]\s*[\w-]+\s*:\s*${HOLE}\s*[,}]`),
    new RegExp(String.raw`:\s*\[\s*${HOLE}\s*\]\s*$`),
  ];
  const open = lines.map((l, i) => [l, i]).filter(([l]) => isOpen.some((re) => re.test(l)));
  if (open.length) problems.push(`${open.length} value(s) still hold a template placeholder, first on line ${open[0][1] + 1}: ${open[0][0].trim()}`);
  lines.forEach((l, i) => {
    const m = l.match(/(?:^|[\s{,])([a-z_]+)\s*:\s*["']?([\w-]+(?:\s*\|\s*[\w-]+)+)["']?\s*(?:$|[,}])/);
    if (m && CHOICES.includes(m[1])) problems.push(`line ${i + 1}: choose one value for \`${m[1]}\` (${m[2]})`);
  });
  const absence = top.get("absence");
  if (absence && !absence.rest) {
    const have = sectionLines("absence").join("\n");
    for (const k of ABSENCE) if (!new RegExp(`^\\s+${k}:\\s*\\S`, "m").test(have)) problems.push(`\`absence.${k}\` is missing; say how it looks or why it cannot happen`);
  }
  const ob = top.get("obligations");
  if (!ob) problems.push("missing section `obligations`: what each layer must do");
  else if (!ob.rest || ob.rest === "{}") {
    const filled = sectionLines("obligations").some((l) => /^\s*-\s*\S/.test(l) || /^\s+[\w-]+:\s*(?!\[\s*\]\s*$)\S/.test(l));
    if (!filled) problems.push("`obligations` is empty; list what the frontend, API, backend or database must do");
  }
  return problems;
}

/** Lint one contract's YAML text. Returns a list of problems. */
function lintYaml(text, { template = false } = {}) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map(stripComment);
  const problems = [];
  const top = new Map();
  lines.forEach((l, i) => {
    const m = l.match(/^([A-Za-z_][\w-]*):(.*)$/);
    if (m) top.set(m[1], { line: i, rest: m[2].trim() });
  });
  if (!top.has("contract_version")) problems.push("no contract_version: is this an experience contract?");
  for (const key of REQUIRED) {
    const at = top.get(key);
    if (!at) { problems.push(`missing section \`${key}\``); continue; }
    const body = lines.slice(at.line + 1).findIndex((l) => l.trim() && indentOf(l) === 0 && !l.startsWith("-"));
    const end = body === -1 ? lines.length : at.line + 1 + body;
    const hasBlock = lines.slice(at.line + 1, end).some((l) => l.trim());
    if (!at.rest && !hasBlock) problems.push(`section \`${key}\` is empty; fill it or say why it does not apply`);
  }

  if (!template) problems.push(...lintFilled(lines, top));

  const reality = top.get("reality");
  if (!reality) return problems;
  if (reality.rest) { problems.push("`reality` must be a map with a `displays` list"); return problems; }
  const after = lines.slice(reality.line + 1);
  const stop = after.findIndex((l) => l.trim() && indentOf(l) === 0);
  const block = stop === -1 ? after : after.slice(0, stop);
  const di = block.findIndex((l) => /^\s+displays:/.test(l));
  if (di === -1) { problems.push("`reality.displays` is missing: list each displayed value with its source of truth"); return problems; }
  const dIndent = indentOf(block[di]);
  const inline = block[di].replace(/^\s+displays:/, "").trim();
  if (inline) {
    if (/^["']?n\/a\b/i.test(inline)) return problems;
    if (inline === "[]") problems.push("`reality.displays` is empty; add a row, or write \"n/a: <reason>\"");
    else problems.push("`reality.displays` must be a list of { shows, source_of_truth } rows");
    return problems;
  }
  const rows = [];
  for (let i = di + 1; i < block.length; i++) {
    const l = block[i];
    if (!l.trim()) continue;
    if (indentOf(l) <= dIndent && !(indentOf(l) === dIndent && l.trim().startsWith("-"))) break;
    const dash = l.match(/^(\s*)-\s*(.*)$/);
    if (dash && indentOf(l) <= dIndent + 2) {
      const rest = dash[2].trim();
      const row = { line: i, fields: {} };
      if (rest.startsWith("{")) Object.assign(row.fields, flowPairs(rest.replace(/^\{|\}$/g, "")));
      else {
        const kv = rest.match(/^([\w-]+)\s*:\s*(.*)$/);
        if (kv) row.fields[kv[1]] = unquote(kv[2]);
        else if (rest) row.fields._scalar = rest;
      }
      rows.push(row);
      continue;
    }
    const kv = l.trim().match(/^([\w-]+)\s*:\s*(.*)$/);
    if (kv && rows.length) rows[rows.length - 1].fields[kv[1]] = unquote(kv[2]);
  }
  if (rows.length === 0) problems.push("`reality.displays` has no rows; add one per displayed value, or write \"n/a: <reason>\"");
  rows.forEach((r, n) => {
    for (const f of ["shows", "source_of_truth"]) {
      if (!r.fields[f]) problems.push(`reality.displays[${n}] has no \`${f}\` (${f === "shows" ? "the value or word on screen" : "the one place it comes from"})`);
    }
  });
  return problems;
}

/** Contracts in a file: the file itself, or each yaml fence in Markdown. */
function contractsIn(path, text) {
  if (!/\.(md|markdown)$/i.test(path)) return [{ name: path, yaml: text }];
  const out = [];
  const re = /^```ya?ml([^\n]*)\n([\s\S]*?)^```/gm;
  let m, n = 0;
  while ((m = re.exec(text.replace(/\r\n?/g, "\n")))) {
    n++;
    const template = m[1].trim() === "template";
    if (/^contract_version:/m.test(m[2])) out.push({ name: `${path} (yaml block ${n}${template ? ", blank template: shape only" : ""})`, yaml: m[2], template });
  }
  return out;
}

function expand(arg) {
  if (existsSync(arg) && statSync(arg).isDirectory()) {
    return readdirSync(arg).filter((f) => /\.(ya?ml)$/i.test(f)).map((f) => join(arg, f));
  }
  return [arg];
}

function selfTest() {
  const good = [
    "contract_version: 1", "action: expense.create", 'intent: "record it now"  # a comment',
    "expectation:", "  ack: { within_ms: 100 }", "continuity:", "  preserve: [draft]",
    "reality:", "  read_your_writes: true", "  displays:",
    '    - shows: "month total, home and list"', '      source_of_truth: "sumMonth(), one function"',
    '    - { shows: "syncing mark", source_of_truth: "row sync state, cleared on server ack" }',
    "failures:", "  - case: offline", "    recovery: none_needed", "absence:", "  not_loaded: skeleton", "  empty: x", "  failed: retry line", "  forbidden: \"n/a: own data\"",
    "language:", "  units: yen", "others:", "  actor_visible: true",
    "seams:", '- what: "syncing mark"', '  why: "family sees it is not there yet"',
    "repair:", "  preferred_path: self_in_place",
    "obligations:", "  fe: [\"show the syncing mark\"]", "  db: []",
  ].join("\n");
  const cases = [
    ["a complete contract passes", lintYaml(good).length === 0],
    ["CRLF line endings pass", lintYaml(good.replace(/\n/g, "\r\n")).length === 0],
    ["a missing section fails", lintYaml(good.replace(/^absence:\n(?:  .*\n)+/m, "")).some((p) => p.includes("`absence`"))],
    ["an empty section fails", lintYaml(good.replace("language:\n  units: yen", "language:")).some((p) => p.includes("`language` is empty"))],
    ["a row without a source of truth fails", lintYaml(good.replace('      source_of_truth: "sumMonth(), one function"\n', "")).some((p) => p.includes("displays[0]"))],
    ["a flow row without shows fails", lintYaml(good.replace('{ shows: "syncing mark", ', "{ ")).some((p) => p.includes("displays[1]"))],
    ["no displays list fails", lintYaml(good.replace(/  displays:\n(    .*\n|      .*\n)+/, "")).some((p) => p.includes("reality.displays` is missing"))],
    ["displays: [] fails", lintYaml(good.replace(/  displays:\n(    .*\n|      .*\n)+/, "  displays: []\n")).length > 0],
    ['displays: "n/a: ..." passes', lintYaml(good.replace(/  displays:\n(    .*\n|      .*\n)+/, '  displays: "n/a: this action shows no value"\n')).length === 0],
    ["a hash inside quotes is not a comment", lintYaml(good.replace('"sumMonth(), one function"', '"view #3, one function"')).length === 0],
    ["a missing absence state fails", lintYaml(good.replace("  failed: retry line\n", "")).some((p) => p.includes("absence.failed"))],
    ["empty obligations fail", lintYaml(good.replace('  fe: ["show the syncing mark"]', "  fe: []")).some((p) => p.includes("`obligations` is empty"))],
    ["missing obligations fail", lintYaml(good.replace(/\nobligations:[\s\S]*$/, "")).some((p) => p.includes("`obligations`"))],
    ["an open choice fails", lintYaml(good.replace("self_in_place", "self_in_place | guided")).some((p) => p.includes("choose one value for `preferred_path`"))],
    ["a placeholder value fails", lintYaml(good.replace("units: yen", 'units: "<currency, units>"')).some((p) => p.includes("placeholder"))],
    ["a comparison sign in a sentence passes", lintYaml(good.replace("units: yen", 'units: "yen, shown as <1 when below one"')).length === 0],
    ["a placeholder inside a finished message passes", lintYaml(good.replace("units: yen", 'units: "Could not sync: <reason in plain words>"')).length === 0],
    ["a dotted placeholder fails", lintYaml(good.replace("expense.create", "<domain>.<action>")).some((p) => p.includes("placeholder"))],
    ["a placeholder in a list fails", lintYaml(good.replace("[draft]", "[<context to keep: draft, scroll>]")).some((p) => p.includes("placeholder"))],
    ["a placeholder in a flow row fails", lintYaml(good.replace('shows: "syncing mark"', 'shows: "<the value>"')).some((p) => p.includes("placeholder"))],
    ["only a fence marked template is a template", contractsIn("x.md", "```yaml template\n" + good + "\n```\n```yaml\n" + good + "\n```\n").map((c) => c.template).join() === "true,false"],
    ["template mode checks only the shape", lintYaml(good.replace("units: yen", 'units: "<currency, units>"'), { template: true }).length === 0],
    ["a Markdown file yields only contract blocks", contractsIn("x.md", "```yaml\nfoo: 1\n```\n\n```yaml\n" + good + "\n```\n").length === 1],
  ];
  const failed = cases.filter(([, ok]) => !ok);
  for (const [name] of failed) console.error(`  FAIL ${name}`);
  if (failed.length) { console.error(`lint-experience-contract self-test: ${failed.length} of ${cases.length} failed`); process.exit(1); }
  console.log(`✓ lint-experience-contract self-test: ${cases.length} cases pass`);
}

const args = process.argv.slice(2);
if (args.includes("--self-test")) {
  selfTest();
} else {
  const files = args.flatMap(expand);
  if (files.length === 0) { console.error("usage: lint-experience-contract.mjs <contract.yaml|dir|doc.md>... | --self-test"); process.exit(2); }
  let bad = 0, total = 0;
  for (const f of files) {
    if (!existsSync(f)) { console.error(`✗ ${f}: not found`); bad++; continue; }
    const contracts = contractsIn(f, readFileSync(f, "utf8"));
    if (contracts.length === 0) { console.error(`✗ ${f}: no contract found`); bad++; continue; }
    for (const c of contracts) {
      total++;
      const problems = lintYaml(c.yaml, { template: c.template });
      if (problems.length) { bad++; console.error(`✗ ${c.name}`); for (const p of problems) console.error(`  - ${p}`); }
      else console.log(`✓ ${c.name}`);
    }
  }
  if (bad) { console.error(`${bad} contract file(s) or block(s) failed of ${total || files.length}`); process.exit(1); }
}
