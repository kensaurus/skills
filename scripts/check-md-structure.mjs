#!/usr/bin/env node
/**
 * FILE: check-md-structure.mjs
 * PURPOSE: Fail CI on markdown whose code fences render wrong in CommonMark:
 *   - a fence left open to the end of the file;
 *   - a fence line with an info string (```json) inside an open fence of the
 *     same character and length. It cannot close that fence, so the next bare
 *     fence closes the OUTER block early and the rest renders as live markdown.
 *     Use a longer outer fence (````markdown) for examples that contain fences.
 * Also fails a link into the root README whose #anchor matches no heading id
 * as GitHub renders it (an icon heading's id starts with a dash).
 * Also fails `\|` in an rg command: ripgrep reads it as a literal bar, so the search
 * finds nothing and looks clean. Keep such commands out of tables.
 * Also fails a `## ` heading that appears twice in one page: a sign that the page holds a copy of itself.
 * Scans every shipped .md/.mdc file except vendored thirdparty-* skills.
 *
 * USAGE:
 *   node scripts/check-md-structure.mjs
 *   node scripts/check-md-structure.mjs --self-test
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = ["skills", "skills-cursor", "commands", "commands-portable", "agents", "rules", "docs", "hooks", "mcp", ".cursor/rules"];
const FILES = ["README.md", "AGENTS.md", "CHANGELOG.md", "SECURITY.md", "CONTRIBUTING.md"];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(md|mdc)$/.test(name)) out.push(p);
  }
  return out;
}

/** Return structure errors for one file's text. */
export function checkFences(rel, text) {
  const errors = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let open = null;
  let inFrontmatter = lines[0] === "---";
  lines.forEach((line, i) => {
    if (inFrontmatter) {
      if (i > 0 && line === "---") inFrontmatter = false;
      return;
    }
    const m = line.match(/^( {0,3})(`{3,}|~{3,})(.*)$/);
    if (!m) return;
    const ch = m[2][0];
    const len = m[2].length;
    const info = m[3].trim();
    if (!open) {
      open = { ch, len, line: i + 1, info };
      return;
    }
    if (ch !== open.ch || len < open.len) return; // literal content inside the open fence
    if (info === "") {
      open = null;
      return;
    }
    errors.push(
      `${rel}:${i + 1}: fence "${m[2]}${info}" inside the ${open.ch.repeat(open.len)}${open.info} block from line ${open.line}; the next bare fence closes the outer block — lengthen the outer fence`,
    );
  });
  if (open) errors.push(`${rel}:${open.line}: fence ${open.ch.repeat(open.len)}${open.info} is never closed`);
  return errors;
}

/**
 * Heading ids as GitHub renders them: tags dropped, lowercase, punctuation
 * removed, spaces to hyphens, a -1/-2 suffix on repeats. A heading that
 * starts with an icon (`## <img …> Tour`) keeps the space, so its id is
 * `-tour`, not `tour`.
 */
export function headingSlugs(text) {
  const seen = new Map();
  const slugs = new Set();
  let fence = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const f = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1];
      else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence) continue;
    const h = line.match(/^#{1,6} (.*)$/);
    if (h) {
      const base = h[1]
        .replace(/<[^>]+>/g, "")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .toLowerCase()
        .replace(/[^\p{L}\p{N} _-]/gu, "")
        .replace(/ /g, "-");
      const n = seen.get(base) || 0;
      seen.set(base, n + 1);
      slugs.add(n ? `${base}-${n}` : base);
    }
    for (const a of line.matchAll(/\b(?:id|name)="([^"]+)"/g)) slugs.add(a[1]);
  }
  return slugs;
}

/** Links into the root README (`#x` inside it, `…README.md#x` elsewhere) that match no heading id. */
export function checkReadmeAnchors(rel, text, slugs) {
  const errors = [];
  const isReadme = rel === "README.md";
  const depth = rel.split("/").length - 1;
  text.replace(/\r\n/g, "\n").split("\n").forEach((line, i) => {
    const re = isReadme ? /(?:\]\(|href=")#([^)"\s]+)/g : /(?:\]\(|href=")((?:\.\.\/)*)README\.md#([^)"\s]+)/g;
    for (const m of line.matchAll(re)) {
      // From another file, only links that resolve to the root README count.
      if (!isReadme && m[1].length / 3 !== depth) continue;
      const id = isReadme ? m[1] : m[2];
      if (!slugs.has(id)) {
        const fix = slugs.has(`-${id}`) ? ` — use #-${id} (the heading starts with an icon)` : "";
        errors.push(`${rel}:${i + 1}: README anchor #${id} matches no heading${fix}`);
      }
    }
  });
  return errors;
}

/**
 * A `## ` heading twice in one page. In 2.18.0 a scripted edit put "$`" in a
 * replacement string, which inserts everything before the match: INSTALL.md
 * held a copy of its own first half until 2026-12-29.
 */
export function checkRepeatedSections(rel, text) {
  const seen = new Map();
  const errors = [];
  let fence = null;
  text.replace(/\r\n/g, "\n").split("\n").forEach((line, i) => {
    const f = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1];
      else if (f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      return;
    }
    if (fence || !line.startsWith("## ")) return;
    const h = line.trimEnd();
    if (seen.has(h)) errors.push(`${rel}:${i + 1}: "${h}" is already on line ${seen.get(h)}; the page may hold a copy of itself`);
    else seen.set(h, i + 1);
  });
  return errors;
}

/** An rg command with `\\|` never matches: agents run the raw text, also from a table cell. */
export function checkRgBars(rel, text) {
  const errors = [];
  text.replace(/\r\n/g, "\n").split("\n").forEach((line, i) => {
    const spans = line.trimStart().startsWith("|") ? line.match(/`[^`]*`/g) || [] : [line];
    if (spans.some((c) => /(?:^|[\s`(&;])rg\s[^`]*\\\|/.test(c))) {
      errors.push(`${rel}:${i + 1}: "\\|" in an rg command matches a literal bar; use a plain | in a code block, outside a table`);
    }
  });
  return errors;
}

function selfTest() {
  const fail = [];
  const slugs = headingSlugs('## <img src="i.png" alt=""> Tour\n## What\'s inside\n## FAQ\n## FAQ\n```\n## Not a heading\n```\n');
  for (const want of ["-tour", "whats-inside", "faq", "faq-1"]) if (!slugs.has(want)) fail.push(`headingSlugs missed ${want}`);
  if (slugs.has("not-a-heading")) fail.push("headingSlugs read a heading inside a fence");
  if (!checkReadmeAnchors("README.md", "[t](#tour)", slugs).some((e) => e.includes("use #-tour"))) fail.push("missed a dashless icon-heading link");
  if (checkReadmeAnchors("README.md", "[t](#-tour) [i](#whats-inside)", slugs).length) fail.push("flagged a correct README link");
  if (!checkReadmeAnchors("docs/A.md", "[r](../README.md#tour)", slugs).length) fail.push("missed a broken link from docs/");
  if (checkReadmeAnchors("docs/A.md", "[r](../README.md#-tour) [o](../skills/x/README.md#tour)", slugs).length) fail.push("flagged a correct link or another README");
  if (checkReadmeAnchors("docs/A.md", "[s](README.md#tour)", slugs).length) fail.push("flagged a link to a sibling README in docs/");
  const nested = checkFences("t.md", "```markdown\n# T\n```json\n{}\n```\nafter\n```\n");
  if (!nested.some((e) => e.includes("lengthen the outer fence"))) fail.push("missed a nested fence");
  const longer = checkFences("t.md", "````markdown\n```json\n{}\n```\n````\n");
  if (longer.length) fail.push(`flagged a correctly lengthened outer fence: ${longer.join("; ")}`);
  const unclosed = checkFences("t.md", "text\n```bash\nls\n");
  if (!unclosed.some((e) => e.includes("never closed"))) fail.push("missed an unclosed fence");
  const front = checkFences("t.md", "---\nname: x\n---\n```\nok\n```\n");
  if (front.length) fail.push("flagged frontmatter or a balanced fence");
  if (!checkRgBars("t.md", '| Leak | `npm run build && rg -l "a\\|b" dist` | stop |').length) fail.push("missed an escaped bar in a table command");
  if (!checkRgBars("t.md", 'rg "a\\|b" src').length) fail.push("missed an escaped bar in a code block");
  if (checkRgBars("t.md", 'rg "a|b" src | wc -l\n| x | `grep "a\\|b"` | rg |').length) fail.push("flagged a plain bar or a grep pattern");
  if (!checkRepeatedSections("t.md", "## A\ntext\n## B\n## A \n").length) fail.push("missed a repeated section");
  if (checkRepeatedSections("t.md", "## A\n### Same\n## B\n### Same\n```\n## A\n```\n").length) fail.push("flagged a subheading or a heading inside a fence");
  if (fail.length) {
    for (const f of fail) console.error(`✗ ${f}`);
    process.exit(1);
  }
  console.log("✓ check-md-structure self-test passed");
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (!isMain) {
  // Imported for its functions; run nothing.
} else if (process.argv.includes("--self-test")) {
  selfTest();
} else {
  const files = DIRS.flatMap((d) => walk(join(repoRoot, d)));
  for (const f of FILES) if (existsSync(join(repoRoot, f))) files.push(join(repoRoot, f));
  const errors = [];
  const readmeSlugs = headingSlugs(readFileSync(join(repoRoot, "README.md"), "utf8"));
  for (const file of files) {
    const rel = relative(repoRoot, file).replace(/\\/g, "/");
    if (rel.includes("/thirdparty-")) continue;
    const text = readFileSync(file, "utf8");
    errors.push(...checkFences(rel, text));
    errors.push(...checkRgBars(rel, text));
    errors.push(...checkRepeatedSections(rel, text));
    errors.push(...checkReadmeAnchors(rel, text, readmeSlugs));
  }
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`);
    console.error(`\n✗ ${errors.length} markdown error(s).`);
    process.exit(1);
  }
  console.log(`✓ Markdown fences balanced and README anchors resolve in ${files.length} files.`);
}
