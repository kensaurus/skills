#!/usr/bin/env node
/**
 * The two parts the installer asks about (ADR-0030): the rules, and the stop
 * check with alerts and status line. Nobody gets them without a yes, a no is
 * remembered, an update keeps what is there, and each can be taken out alone.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const installer = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "install.mjs");
const homes = [];
function expect(condition, message) {
  if (!condition) throw new Error(message);
}

function home(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "kenji-choices-"));
  homes.push(dir);
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  }
  return dir;
}

/** `typed`: what a person types at the questions. Without it nobody is there. */
function run(dir, args, typed) {
  const env = { ...process.env, HOME: dir, USERPROFILE: dir, KENJI_CLAUDE_MANAGED_DIR: join(dir, "no-policy") };
  if (typed !== undefined) env.KENJI_TEST_TTY = "1";
  const r = spawnSync(process.execPath, [installer, ...args], { env, encoding: "utf8", input: typed ?? "" });
  return { code: r.status, out: r.stdout + r.stderr };
}
const ok = (dir, args, typed) => {
  const r = run(dir, args, typed);
  expect(r.code === 0, `${args.join(" ")} exited ${r.code}:\n${r.out}`);
  return r.out;
};
const list = (dir, rel) => (existsSync(join(dir, rel)) ? readdirSync(join(dir, rel)) : []);
const text = (dir, rel) => readFileSync(join(dir, rel), "utf8");
const state = (dir) => `${list(dir, ".claude/rules").length ? "rules" : "-"} ${list(dir, ".claude/kenji-hooks").length ? "extras" : "-"}`;
const settings = '{"model":"opus"}\n';
const claude = { ".claude/settings.json": settings };

const cases = {
  "a preview asks nothing, writes nothing and names the two parts"() {
    const dir = home(claude);
    const out = ok(dir, ["--claude", "--dry-run"], "");
    expect(list(dir, ".claude").join() === "settings.json" && !existsSync(join(dir, ".kenji")), "the preview wrote files");
    expect(out.includes("--with-rules") && out.includes("--with-extras") && !out.includes("[Y/n]"), `the preview does not explain the choice:\n${out}`);
    expect(out.split("\n").length < 40, `the preview is ${out.split("\n").length} lines long`);
  },
  "with nobody to ask, neither part is added, and verify passes"() {
    const dir = home(claude);
    const out = ok(dir, ["--claude"]);
    expect(state(dir) === "- -", `got ${state(dir)}`);
    expect(text(dir, ".claude/settings.json") === settings, "settings.json was changed");
    expect(out.includes("--claude --with-rules") && out.includes("--claude --with-extras"), "the run does not say how to add them");
    expect(list(dir, ".claude/skills").length > 20 && !list(dir, ".claude/skills").includes("babysit"), "wrong skills: none, or Cursor's own");
    ok(dir, ["--claude", "--verify"]);
  },
  "Enter is a yes, and both parts verify"() {
    const dir = home(claude);
    ok(dir, ["--claude"], "\n\n");
    expect(state(dir) === "rules extras", `got ${state(dir)}`);
    expect(!list(dir, ".claude/rules").includes("shell-first-search.md"), "Cursor's search note went to Claude Code");
    ok(dir, ["--claude", "--verify"]);
    rmSync(join(dir, ".claude/kenji-hooks/completion-gate.mjs"));
    expect(run(dir, ["--claude", "--verify"]).code === 1, "verify missed a deleted script");
  },
  "a no is remembered, and a flag changes it"() {
    const dir = home(claude);
    ok(dir, ["--claude"], "what\nn\nno\n");
    expect(state(dir) === "- -", `got ${state(dir)}`);
    expect(!ok(dir, ["--claude"], "").includes("[Y/n]"), "an update asked again");
    ok(dir, ["--claude", "--with-rules"]);
    expect(state(dir) === "rules -", `got ${state(dir)}`);
    ok(dir, ["--claude"]);
    expect(state(dir) === "rules -", `an update changed the choice to ${state(dir)}`);
  },
  "stopping at a question changes nothing"() {
    const dir = home(claude);
    const r = run(dir, ["--claude"], "y\n");
    expect(r.code === 1 && r.out.includes("Nothing was installed"), `exit ${r.code}:\n${r.out}`);
    expect(list(dir, ".claude").join() === "settings.json" && !existsSync(join(dir, ".kenji")), "files were written");
  },
  "flags answer the questions"() {
    const dir = home(claude);
    ok(dir, ["--claude", "--yes", "--no-rules"], "");
    expect(state(dir) === "- extras", `got ${state(dir)}`);
    const only = home(claude);
    ok(only, ["--claude", "--only", "rules"]);
    expect(state(only) === "rules -" && !list(only, ".claude/skills").length, `--only rules gave ${state(only)}`);
  },
  "each part can be taken out alone, and stays out"() {
    const own = "# Mine\r\nUse tabs.\r\n";
    const dir = home({ ...claude, ".codex/AGENTS.md": own });
    ok(dir, ["--claude", "--codex", "--yes"]);
    ok(dir, ["--uninstall", "--only", "rules", "--yes"]);
    expect(state(dir) === "- extras", `after the rules: ${state(dir)}`);
    expect(text(dir, ".codex/AGENTS.md") === own, "AGENTS.md is not as it was");
    expect(list(dir, ".codex").join() === "AGENTS.md", `left in .codex: ${list(dir, ".codex")}`);
    ok(dir, ["--uninstall", "--only", "hooks,statusline", "--yes"]);
    expect(state(dir) === "- -", `after the extras: ${state(dir)}`);
    expect(JSON.stringify(JSON.parse(text(dir, ".claude/settings.json"))) === settings.trim(), "settings.json kept an entry");
    ok(dir, ["--claude", "--codex"], "");
    expect(state(dir) === "- -" && text(dir, ".codex/AGENTS.md") === own, "an update brought a part back");
    ok(dir, ["--uninstall", "--yes"]);
    expect(text(dir, ".claude/settings.json") === settings && !existsSync(join(dir, ".kenji")), "the full removal left something");
    expect(run(dir, ["--uninstall", "--yes"]).out.includes("Nothing of this pack is installed"), "a second removal is not clear");
    expect(run(dir, ["--uninstall", "--only", "skills", "--yes"]).code === 1, "--uninstall --only skills was accepted");
  },
  "your own AGENTS.md text stays, also when you edit it later"() {
    const dir = home({ ".codex/AGENTS.md": "top\n" });
    ok(dir, ["--codex", "--with-rules"]);
    expect(text(dir, ".codex/AGENTS.md").startsWith("top\n\n\n<!-- Generated by kenji"), "the user's text is not first");
    writeFileSync(join(dir, ".codex/AGENTS.md"), text(dir, ".codex/AGENTS.md").replace("top", "top edited") + "bottom\n");
    ok(dir, ["--codex"]);
    const now = text(dir, ".codex/AGENTS.md");
    expect(now.startsWith("top edited\nbottom\n") && now.match(/Generated by kenji/g).length === 1, `after an update:\n${now.slice(0, 200)}`);
    ok(dir, ["--codex", "--verify"]);
    ok(dir, ["--uninstall", "--yes"]);
    expect(text(dir, ".codex/AGENTS.md") === "top edited\nbottom\n", "removal changed the user's text");
  },
  "the block in GEMINI.md holds no at-sign, which Gemini CLI would read as an import"() {
    const dir = home({ ".gemini/GEMINI.md": "top\n" });
    ok(dir, ["--gemini", "--with-rules"]);
    const now = text(dir, ".gemini/GEMINI.md");
    expect(now.includes("End of the kenji rules"), "the rules are missing");
    expect(!now.includes("@"), `at-sign in: ${now.split("\n").find((l) => l.includes("@"))}`);
  },
  "no character of your AGENTS.md text is lost, whatever the editor did to it"() {
    const spoil = {
      "a blank line before the block was deleted": (t) => t.replace(/^top\n+/, "top\n"),
      "all blank lines before the block were deleted": (t) => t.replace(/^top\n+/, "top"),
      "Windows line ends": (t) => t.replace(/\n/g, "\r\n"),
      "no newline at the end": (t) => t.trimEnd(),
      "text right below the block": (t) => `${t}bottom`,
    };
    for (const [what, change] of Object.entries(spoil)) for (const start of ["top\n", "top"]) {
      const dir = home({ ".codex/AGENTS.md": start });
      ok(dir, ["--codex", "--only", "rules"]);
      writeFileSync(join(dir, ".codex/AGENTS.md"), change(text(dir, ".codex/AGENTS.md")));
      if (!what.startsWith("all blank")) ok(dir, ["--codex", "--only", "rules", "--verify"]);
      ok(dir, ["--uninstall", "--yes"]);
      const left = text(dir, ".codex/AGENTS.md").replace(/\r/g, "").trimEnd();
      const want = what.startsWith("text right") ? /^top\n+bottom$/ : /^top$/;
      expect(want.test(left), `${what}, file ${JSON.stringify(start)}: ${JSON.stringify(left.slice(0, 80))}`);
    }
  },
  "a later yes by --only counts, and a no to something installed is said as it is"() {
    const dir = home(claude);
    ok(dir, ["--claude"], "n\nn\n");
    ok(dir, ["--claude", "--only", "rules"]);
    expect(ok(dir, ["--claude"]).includes("The rules from your earlier install were updated"), "rules added with --only were not updated later");
    ok(dir, ["--claude", "--no-rules"]);
    const again = ok(dir, ["--claude"]);
    expect(again.includes("still on for Claude Code") && state(dir) === "rules -", `rules that are on were called not installed:\n${again}`);
    expect(ok(dir, ["--claude", "--verify"]).includes("although you said no"), "verify does not say the rules are still on");
  },
  "a skill or command that left the pack moves to ~/.kenji/kept, edits included, and a same-named one of yours stays"() {
    const dir = home({ ...claude, ".claude/skills/docs-adr/SKILL.md": "my own docs-adr\n" });
    ok(dir, ["--claude"]);
    // As an earlier release left it: in its record, with one file edited since.
    const ledgerAt = join(dir, ".kenji/install-ledger.json");
    const ledger = JSON.parse(readFileSync(ledgerAt, "utf8"));
    for (const rel of ["skills/debug-error/SKILL.md", "commands/adr.md"]) {
      mkdirSync(dirname(join(dir, ".claude", rel)), { recursive: true });
      writeFileSync(join(dir, ".claude", rel), "old text, edited by me\n");
      ledger.paths[join(dir, ".claude", rel.replace("/SKILL.md", ""))] = { kind: "item", existed: false, files: { [rel.startsWith("skills") ? "SKILL.md" : ""]: "hash of the unedited file" } };
    }
    writeFileSync(ledgerAt, JSON.stringify(ledger));
    expect(ok(dir, ["--claude", "--dry-run"]).includes("debug-error, which left this pack"), "the preview does not say it");
    const out = ok(dir, ["--claude"]);
    expect(out.includes("2 item(s) left this pack") && out.includes("debug-error, /adr"), `the run does not name them:\n${out}`);
    expect(!existsSync(join(dir, ".claude/skills/debug-error")) && !existsSync(join(dir, ".claude/commands/adr.md")), "one is still there");
    const kept = readdirSync(join(dir, ".kenji/kept"), { recursive: true }).map((f) => f.replaceAll("\\", "/"));
    for (const end of ["skills/debug-error/SKILL.md", "commands/adr.md"]) expect(kept.filter((f) => f.endsWith(end)).length === 1, `${end} was not kept once: ${kept}`);
    expect(text(dir, ".claude/skills/docs-adr/SKILL.md") === "my own docs-adr\n", "the user's own skill is gone");
    mkdirSync(join(dir, ".claude/skills/debug-error"));
    writeFileSync(join(dir, ".claude/skills/debug-error/SKILL.md"), "put back\n");
    expect(!ok(dir, ["--claude"]).includes("left this pack"), "the next run says it again");
    expect(text(dir, ".claude/skills/debug-error/SKILL.md") === "put back\n", "a copy the user put back was taken again");
  },
  "the rules in AGENTS.md name nothing Codex lacks"() {
    const dir = home({ ".codex/config.toml": "" });
    ok(dir, ["--codex", "--with-rules"]);
    const rules = text(dir, ".codex/AGENTS.md");
    for (const word of ["Cursor", "Grep", "SemanticSearch", "Next.js", "don't ask twice"]) expect(!rules.includes(word), `AGENTS.md says "${word}"`);
    expect(rules.length < 8000, `AGENTS.md is ${rules.length} characters`);
  },
  "--verify --yes checks what is installed, not what a yes would add"() {
    const dir = home(claude);
    ok(dir, ["--claude"]);
    ok(dir, ["--claude", "--verify", "--yes"]);
    expect(run(dir, ["--claude", "--verify", "--with-rules"]).code === 1, "--with-rules did not look for the rules");
    ok(dir, ["--claude", "--with-rules"]);
    rmSync(join(dir, ".claude/rules/senior-engineer.md"));
    expect(run(dir, ["--claude", "--verify", "--yes"]).code === 1, "a missing rule was not found");
  },
  "a saved no holds for --link too"() {
    const dir = home(claude);
    ok(dir, ["--claude", "--no-rules", "--no-extras"]);
    ok(dir, ["--claude", "--link"]);
    expect(state(dir) === "- -", `got ${state(dir)}`);
  },
  "an older release that brings a removed skill back: the next update takes it again"() {
    const dir = home(claude);
    const at = join(dir, ".claude/skills/debug-error");
    const older = () => {
      mkdirSync(at, { recursive: true });
      writeFileSync(join(at, "SKILL.md"), "from 2.24.1\n");
      const ledger = JSON.parse(text(dir, ".kenji/install-ledger.json"));
      ledger.paths[at] = { kind: "item", existed: false, files: {} };
      writeFileSync(join(dir, ".kenji/install-ledger.json"), JSON.stringify(ledger));
    };
    ok(dir, ["--claude"]);
    for (const time of ["first", "second"]) {
      older();
      expect(ok(dir, ["--claude"]).includes("left this pack") && !existsSync(at), `still there after the ${time} update`);
    }
  },
  "a skill the user had before the pack, put back after the update, stays"() {
    const at = ".claude/skills/debug-error/SKILL.md";
    const dir = home({ ...claude, [at]: "mine, from before\n" });
    ok(dir, ["--claude"]);
    // As 2.24.1 left it: its own skill there, the user's in the record.
    const ledgerAt = join(dir, ".kenji/install-ledger.json");
    const ledger = JSON.parse(readFileSync(ledgerAt, "utf8"));
    const keepAt = join(dir, ".kenji/kept/before/debug-error");
    mkdirSync(keepAt, { recursive: true });
    writeFileSync(join(keepAt, "SKILL.md"), "mine, from before\n");
    writeFileSync(join(dir, at), "from 2.24.1\n");
    ledger.paths[join(dir, ".claude/skills/debug-error")] = { kind: "item", existed: true, kept: true, keepAt, files: { "SKILL.md": "a hash" } };
    writeFileSync(ledgerAt, JSON.stringify(ledger));
    expect(ok(dir, ["--claude"]).includes("left this pack"), "the pack's copy was not taken out");
    for (const time of ["first", "second"]) {
      mkdirSync(dirname(join(dir, at)), { recursive: true });
      writeFileSync(join(dir, at), "mine, from before\n");
      expect(!ok(dir, ["--claude"]).includes("left this pack") && text(dir, at) === "mine, from before\n", `taken out at the ${time} update`);
    }
  },
  "text below rules that have no end mark stays in AGENTS.md"() {
    const mark = "<!-- End of the kenji rules. Text outside this block is yours. -->\n";
    const at = ".codex/AGENTS.md";
    const mine = "## Mine\nUse tabs.\n";
    for (const eol of ["\n", "\r\n"]) {
      const dir = home({ ".codex/config.toml": "", [at]: "Top text.\n" });
      ok(dir, ["--codex", "--with-rules"]);
      const cut = text(dir, at).replace(mark, "");
      expect(cut !== text(dir, at), "there was no end mark to take out");
      writeFileSync(join(dir, at), (cut + mine).replaceAll("\n", eol));
      ok(dir, ["--codex"]);
      const now = text(dir, at).replaceAll("\r\n", "\n");
      expect(now.startsWith("Top text.\n") && now.includes(mine) && now.endsWith(mark), `not all text is there:\n${now.slice(0, 200)}`);
      expect(now.split("Generated by kenji").length === 2 && now.split("Use tabs.").length === 2, "something is there twice");
    }
    const dir = home({ ".codex/config.toml": "" });
    ok(dir, ["--codex", "--with-rules"]);
    writeFileSync(join(dir, at), text(dir, at).replace(mark, "").replace("# ", "# Changed ") + mine);
    for (const args of [[], ["--no-backup"]]) {
      const before = text(dir, at);
      const out = ok(dir, ["--codex", ...args]);
      expect(out.includes("had no end mark"), `the run does not say where the text went:\n${out}`);
      const copies = [...list(dir, ".codex").filter((f) => f.startsWith("AGENTS.md.bak")).map((f) => `.codex/${f}`), ...(existsSync(join(dir, ".kenji/kept")) ? readdirSync(join(dir, ".kenji/kept"), { recursive: true }).map(String).filter((f) => f.endsWith("AGENTS.md")).map((f) => `.kenji/kept/${f}`) : [])];
      expect(copies.some((f) => text(dir, f) === before), "the old file was not copied");
      writeFileSync(join(dir, at), `${before}more\n`);
    }
  },
  "--clean leaves a rules folder alone that is not part of the run"() {
    const dir = home({ ...claude, ".claude/rules/mine.md": "mine\n" });
    ok(dir, ["--claude", "--clean"]);
    expect(text(dir, ".claude/rules/mine.md") === "mine\n", "the user's rule is gone");
  },
};

try {
  for (const [name, test] of Object.entries(cases)) {
    try { test(); } catch (err) { throw new Error(`${name}: ${err.message}`, { cause: err }); }
  }
  process.stdout.write(`✓ installer choices passed (${Object.keys(cases).length} cases).\n`);
} finally {
  for (const dir of homes) rmSync(dir, { recursive: true, force: true });
}
