#!/usr/bin/env node
/**
 * FILE: check-experience-sync.mjs
 * PURPOSE: Keep the pack's copies of the experience framework equal to the
 *   canonical text in Mushi Mushi's docs/experience/ (CC BY 4.0, ADR 0135).
 *
 *   Four blocks are copied word for word: the breakdown codes, the decision
 *   order and the border rules (breakdowns.md), and the evidence levels E0-E4
 *   (confidence.md). Each copy sits between markers whose begin line is the
 *   stamp:
 *
 *     <!-- ebt:begin codes | ebt: v1.1, source: kensaurus/mushi-mushi@<sha> docs/experience/breakdowns.md, CC BY 4.0 -->
 *     ...the block, unchanged...
 *     <!-- ebt:end codes -->
 *
 *   docs/experience-canonical.lock.json holds the upstream sha and a sha256 of
 *   each block (line endings and trailing spaces normalised). The check fails
 *   when a copy is missing, appears twice, differs from the lock, or carries a
 *   stamp sha other than the lock's.
 *
 * USAGE:
 *   node scripts/check-experience-sync.mjs                 # verify; exit 1 on drift
 *   node scripts/check-experience-sync.mjs --self-test     # test the checker itself
 *   node scripts/check-experience-sync.mjs --refresh <mushi-mushi checkout> [--ref origin/master]
 *       Reads the canonical files at <ref> (default HEAD) with `git show`, so a
 *       dirty or feature-branch checkout does not leak in; rewrites the lock and
 *       the stamped blocks in every copy. Review the diff before committing.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCK_REL = "docs/experience-canonical.lock.json";
const LABEL = "v1.1";
const REPO = "kensaurus/mushi-mushi";

/** Which upstream file and section each block comes from. */
const BLOCKS = {
  codes: { file: "docs/experience/breakdowns.md", heading: "The codes", pick: "table" },
  "decision-order": { file: "docs/experience/breakdowns.md", heading: "Decision order", pick: "fence" },
  "border-rules": { file: "docs/experience/breakdowns.md", heading: "Border rules", pick: "body" },
  "evidence-levels": { file: "docs/experience/confidence.md", heading: "The evidence ladder", pick: "table:| Level" },
};

/** Every copy must carry every block. */
const COPIES = [
  "docs/EXPERIENCE-LENSES.md",
  "skills/design-experience-contract/references/lenses-quick.md",
];

function normalize(text) {
  return text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n").trim();
}

function hash(text) {
  return createHash("sha256").update(normalize(text), "utf8").digest("hex");
}

/** The body of a `## heading` section, up to the next `## ` heading. */
function section(markdown, heading) {
  const lines = normalize(markdown).split("\n");
  const start = lines.findIndex((l) => l === `## ${heading}`);
  if (start === -1) throw new Error(`no "## ${heading}" section`);
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end);
}

/** Pull one block out of an upstream file, per its BLOCKS rule. */
function extract(markdown, rule) {
  const lines = section(markdown, rule.heading);
  if (rule.pick === "body") return normalize(lines.join("\n"));
  if (rule.pick === "fence") {
    const a = lines.findIndex((l) => l.startsWith("```"));
    const b = lines.findIndex((l, i) => i > a && l.startsWith("```"));
    if (a === -1 || b === -1) throw new Error(`no fenced block under "## ${rule.heading}"`);
    return lines.slice(a, b + 1).join("\n");
  }
  if (rule.pick.startsWith("table")) {
    const prefix = rule.pick.split(":")[1] ?? "|";
    const a = lines.findIndex((l) => l.startsWith(prefix));
    if (a === -1) throw new Error(`no table starting "${prefix}" under "## ${rule.heading}"`);
    let b = a;
    while (b + 1 < lines.length && lines[b + 1].startsWith("|")) b++;
    return lines.slice(a, b + 1).join("\n");
  }
  throw new Error(`unknown pick ${rule.pick}`);
}

function stampLine(id, sha, file) {
  return `<!-- ebt:begin ${id} | ebt: ${LABEL}, source: ${REPO}@${sha} ${file}, CC BY 4.0 -->`;
}

const BEGIN_RE = /^<!-- ebt:begin ([a-z-]+) \| ebt: [^,]+, source: [^@]+@([0-9a-f]{7,40}) [^,]+, CC BY 4\.0 -->$/;

/** Find every stamped block in a document. */
function findBlocks(text) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const found = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(BEGIN_RE);
    if (!m) continue;
    const end = lines.findIndex((l, j) => j > i && l.trim() === `<!-- ebt:end ${m[1]} -->`);
    found.push({ id: m[1], sha: m[2], begin: i, end, body: end === -1 ? null : lines.slice(i + 1, end).join("\n") });
  }
  return found;
}

/** Compare copies against the lock. `docs` maps a path to its text. */
function check(lock, docs) {
  const errors = [];
  for (const [rel, text] of Object.entries(docs)) {
    if (text == null) { errors.push(`${rel}: file missing`); continue; }
    const found = findBlocks(text);
    for (const id of Object.keys(lock.blocks)) {
      const mine = found.filter((b) => b.id === id);
      if (mine.length === 0) { errors.push(`${rel}: no "${id}" block (<!-- ebt:begin ${id} ... -->)`); continue; }
      if (mine.length > 1) { errors.push(`${rel}: "${id}" appears ${mine.length} times`); continue; }
      const b = mine[0];
      if (b.body == null) { errors.push(`${rel}: "${id}" has no <!-- ebt:end ${id} --> line`); continue; }
      if (b.sha !== lock.source.sha) errors.push(`${rel}: "${id}" stamp says ${b.sha}, the lock says ${lock.source.sha}`);
      if (hash(b.body) !== lock.blocks[id].sha256) {
        errors.push(`${rel}: "${id}" differs from ${lock.blocks[id].file} at ${lock.source.sha.slice(0, 12)}. Copy the upstream text back, or run --refresh against the mushi-mushi checkout`);
      }
    }
    for (const b of found) if (!(b.id in lock.blocks)) errors.push(`${rel}: unknown block "${b.id}"`);
  }
  return errors;
}

/** Replace each stamped block's stamp and body with the upstream text. */
function rewrite(text, sha, upstream) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  for (const b of findBlocks(lines.join("\n")).reverse()) {
    if (!(b.id in upstream) || b.end === -1) continue;
    const indent = lines[b.begin].match(/^\s*/)[0];
    lines = [
      ...lines.slice(0, b.begin),
      indent + stampLine(b.id, sha, BLOCKS[b.id].file),
      ...upstream[b.id].split("\n"),
      ...lines.slice(b.end),
    ];
  }
  return lines.join(eol);
}

function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

function refresh(repo, ref) {
  const sha = git(repo, ["rev-parse", ref]).trim();
  const upstream = {};
  const blocks = {};
  for (const [id, rule] of Object.entries(BLOCKS)) {
    upstream[id] = extract(git(repo, ["show", `${ref}:${rule.file}`]), rule);
    blocks[id] = { file: rule.file, section: rule.heading, sha256: hash(upstream[id]) };
  }
  const lock = {
    $comment: "Written by: node scripts/check-experience-sync.mjs --refresh <mushi-mushi checkout> --ref <ref>. Do not edit by hand.",
    label: LABEL,
    license: "CC BY 4.0 (kensaurus LLC, Mushi Mushi docs/experience, ADR 0135)",
    source: { repo: REPO, ref, sha },
    blocks,
    copies: COPIES,
  };
  writeFileSync(join(root, LOCK_REL), `${JSON.stringify(lock, null, 2)}\n`);
  for (const rel of COPIES) {
    const path = join(root, rel);
    const before = readFileSync(path, "utf8");
    const after = rewrite(before, sha, upstream);
    if (after !== before) writeFileSync(path, after);
    console.log(`${after === before ? "unchanged" : "rewrote  "} ${rel}`);
  }
  console.log(`lock: ${LOCK_REL} at ${REPO}@${sha} (${ref})`);
}

function selfTest() {
  const breakdowns = [
    "# Title", "", "## The codes", "", "| Family | Code |", "|---|---|", "| T | `ack` |", "", "More text.", "",
    "## Decision order", "", "Ask in this order.", "", "```", "Q0  any?  no -> none", "```", "", "After.", "",
    "## Border rules", "", "- **R1.** one", "- **R5.** five,", "  wrapped", "- an unnumbered rule", "",
    "## Examples", "", "| x |",
  ].join("\n");
  const confidence = [
    "## The evidence ladder", "", "| Kind | Points by |", "|---|---|", "| symbol | words |", "",
    "| Level | Name | Rule |", "|---|---|---|", "| E0 | Guess | words only |", "", "- note", "", "## Next",
  ].join("\n");
  const files = { "docs/experience/breakdowns.md": breakdowns, "docs/experience/confidence.md": confidence };
  const upstream = Object.fromEntries(Object.entries(BLOCKS).map(([id, r]) => [id, extract(files[r.file], r)]));
  const sha = "a".repeat(40);
  const lock = {
    source: { repo: REPO, ref: "HEAD", sha },
    blocks: Object.fromEntries(Object.entries(upstream).map(([id, t]) => [id, { file: BLOCKS[id].file, sha256: hash(t) }])),
  };
  const doc = (blocks, s = sha) => ["# Copy", "", ...Object.entries(blocks).flatMap(([id, t]) =>
    [stampLine(id, s, BLOCKS[id].file), t, `<!-- ebt:end ${id} -->`, ""])].join("\n");
  const cases = [
    ["border rules keep R5's wrapped line and the unnumbered bullet", upstream["border-rules"].includes("  wrapped") && upstream["border-rules"].includes("unnumbered"), true],
    ["the evidence table skips the Kind table", upstream["evidence-levels"].startsWith("| Level") && !upstream["evidence-levels"].includes("symbol"), true],
    ["the decision order keeps its fences", upstream["decision-order"].startsWith("```") && upstream["decision-order"].endsWith("```"), true],
    ["an exact copy passes", check(lock, { d: doc(upstream) }).length === 0, true],
    ["a CRLF copy with trailing spaces passes", check(lock, { d: doc(upstream).replace(/\n/g, "  \r\n") }).length === 0, true],
    ["an edited block fails", check(lock, { d: doc({ ...upstream, codes: upstream.codes.replace("ack", "akc") }) }).length > 0, true],
    ["a missing block fails", check(lock, { d: doc({ codes: upstream.codes }) }).length > 0, true],
    ["a block without its end marker fails", check(lock, { d: doc(upstream).replace("<!-- ebt:end codes -->", "") }).length > 0, true],
    ["a stamp sha other than the lock's fails", check(lock, { d: doc(upstream, "b".repeat(40)) }).length > 0, true],
    ["a missing file fails", check(lock, { d: null }).length > 0, true],
    ["rewrite restores an edited block", check(lock, { d: rewrite(doc({ ...upstream, codes: "| stale |" }, "c".repeat(40)), sha, upstream) }).length === 0, true],
  ];
  let failed = 0;
  for (const [name, got, want] of cases) {
    if (got !== want) { failed++; console.error(`  FAIL ${name}`); }
  }
  if (failed) { console.error(`check-experience-sync self-test: ${failed} of ${cases.length} failed`); process.exit(1); }
  console.log(`✓ check-experience-sync self-test: ${cases.length} cases pass`);
}

const args = process.argv.slice(2);
if (args.includes("--self-test")) {
  selfTest();
} else if (args.includes("--refresh")) {
  const repo = args[args.indexOf("--refresh") + 1];
  const ref = args.includes("--ref") ? args[args.indexOf("--ref") + 1] : "HEAD";
  if (!repo || repo.startsWith("--")) { console.error("usage: --refresh <mushi-mushi checkout> [--ref <ref>]"); process.exit(2); }
  refresh(repo, ref);
} else {
  const lockPath = join(root, LOCK_REL);
  if (!existsSync(lockPath)) { console.error(`${LOCK_REL} is missing; run --refresh`); process.exit(1); }
  const lock = JSON.parse(readFileSync(lockPath, "utf8"));
  const docs = Object.fromEntries(COPIES.map((rel) => {
    const p = join(root, rel);
    return [rel, existsSync(p) ? readFileSync(p, "utf8") : null];
  }));
  const errors = check(lock, docs);
  if (errors.length) {
    console.error(`✗ experience blocks drifted from ${LOCK_REL}:`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`✓ ${COPIES.length} copies carry the ${Object.keys(lock.blocks).length} canonical experience blocks at ${lock.source.repo}@${lock.source.sha.slice(0, 12)}`);
}
