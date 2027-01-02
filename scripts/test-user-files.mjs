#!/usr/bin/env node
/**
 * The user's own files survive the installer: a skill of theirs under one of
 * this pack's names, an install record that cannot be read, --clean and
 * --restore, two runs at once, and text added to a file this pack wrote.
 * Each case has its own throwaway HOME, and the cases run side by side.
 *
 *   node scripts/test-user-files.mjs   # exit 0 on pass, 1 on failure
 */
import { execFile } from "node:child_process";
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const installer = process.env.KENJI_TEST_INSTALLER ?? join(repoRoot, "bin", "install.mjs");

/** These tests are about the whole install, so they take the recommended
 *  answers. scripts/test-choices.mjs covers the questions themselves. */
function answered(args) {
  return args.some((a) => a === "--uninstall" || /^--(?:with|no)-(?:rules|extras)$/.test(a)) ? args : [...args, "--yes"];
}
const CORE = ["--profile", "core"];
const LEDGER = ".kenji/install-ledger.json";

/** Every path under root: "D" for a folder, "L…" for a link, the text for a file. */
function treeOf(root, rel = "", out = {}) {
  for (const e of readdirSync(join(root, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) out[r] = `L${readlinkSync(join(root, r))}`;
    else if (e.isDirectory()) { out[`${r}/`] = "D"; treeOf(root, r, out); } else out[r] = readFileSync(join(root, r), "latin1");
  }
  return out;
}
const diff = (was, now) => [
  ...Object.keys(was).filter((k) => !(k in now)).map((k) => `lost ${k}`),
  ...Object.keys(now).filter((k) => !(k in was)).map((k) => `left ${k}`),
  ...Object.keys(was).filter((k) => k in now && was[k] !== now[k]).map((k) => `changed ${k}`),
];

const cases = [];
const test = (name, fn) => cases.push({ name, fn });

function homeFor(expect) {
  const root = mkdtempSync(join(tmpdir(), "kenji-user-files-"));
  const at = (rel) => join(root, rel);
  const h = {
    root, at,
    put(rel, text) { mkdirSync(dirname(at(rel)), { recursive: true }); writeFileSync(at(rel), text); },
    text: (rel) => (existsSync(at(rel)) ? readFileSync(at(rel), "utf8") : null),
    tree: () => treeOf(root),
    ledger: () => JSON.parse(readFileSync(at(LEDGER), "utf8")),
    start: (args) => new Promise((done) => {
      execFile(process.execPath, [installer, ...answered(args)], {
        env: { ...process.env, HOME: root, USERPROFILE: root, KENJI_CLAUDE_MANAGED_DIR: at("no-policy") }, encoding: "utf8", maxBuffer: 1 << 26,
      }, (err, stdout, stderr) => done({ status: err ? err.code : 0, stdout, stderr }));
    }),
    async run(...args) {
      const r = await h.start(args);
      expect(r.status === 0, `${args.join(" ")} exited ${r.status}: ${r.stderr}`);
      return r;
    },
    same(before, when) {
      const d = diff(before, h.tree());
      expect(!d.length, `${when}: ${d.slice(0, 6).join(", ")}${d.length > 6 ? ` and ${d.length - 6} more` : ""}`);
    },
    /** Files under ~/.kenji/kept whose path ends in `end`, as text. */
    kept: (end) => Object.entries(h.tree()).filter(([k]) => k.startsWith(".kenji/kept/") && k.endsWith(end)).map(([, v]) => v),
  };
  return h;
}

const MINE = "---\nname: research\ndescription: mine\n---\nmy own text\n";

for (const [label, install] of [
  ["copy", ["--claude", "--codex", "--gemini", ...CORE]],
  ["link", ["--claude", "--codex", "--gemini", "--link", ...CORE]],
  ["copy, no backups", ["--claude", "--codex", "--gemini", "--no-backup", ...CORE]],
]) {
  test(`same names as the pack's, installed twice (${label})`, async (h, expect) => {
    h.put(".claude/skills/research/SKILL.md", MINE);
    h.put(".claude/skills/research/notes/mine.md", "my notes\n");
    h.put(".agents/skills/research/SKILL.md", `${MINE}agents\n`);
    h.put(".claude/agents/debugger.md", "my own debugger\n");
    h.put(".claude/rules/senior-engineer.md", "my own rule\n");
    h.put(".gemini/commands/research.toml", 'description = "mine"\n');
    h.put("elsewhere/kept-by-me/SKILL.md", "a skill I keep in another folder\n");
    symlinkSync(h.at("elsewhere/kept-by-me"), h.at(".claude/skills/docs-writer"), process.platform === "win32" ? "junction" : "dir");
    const before = h.tree();
    const first = await h.run(...install);
    expect(first.stdout.includes("of yours had the same name"), "the install did not say that it replaced the user's items");
    expect(h.text(".claude/skills/research/SKILL.md") !== MINE, "fixture: the install did not replace the skill");
    await h.run(...install);
    await h.run("--verify", ...install.filter((a) => a !== "--no-backup"));
    await h.run("--uninstall", "--yes");
    h.same(before, "uninstall did not put the user's items back");
  });
}

for (const [label, text] of [["empty", ""], ["cut off", '{ "version": 1, "pa'], ["another version", '{"version":2,"paths":{}}'], ["wrong shape", '{"version":1,"paths":[]}']]) {
  test(`an install record that cannot be read (${label})`, async (h, expect) => {
    h.put(".claude/skills/research/SKILL.md", MINE);
    h.put(".codex/AGENTS.md", "# My own rules\n");
    await h.run("--claude", "--codex", ...CORE);
    h.put(LEDGER, text);
    const broken = h.tree();
    const un = await h.start(["--uninstall", "--yes"]);
    expect(un.status === 1 && un.stderr.includes("cannot be read"), `uninstall went on without a readable record (exit ${un.status})`);
    h.same(broken, "a refused uninstall changed files");
    const v = await h.start(["--verify", "--claude", "--codex", ...CORE]);
    expect(v.status === 1 && v.stderr.includes("cannot be read"), "--verify does not say the record cannot be read");
    // The way out the message gives.
    await h.run("--claude", "--codex", ...CORE);
    await h.run("--uninstall", "--yes");
    expect(!existsSync(h.at(".claude/skills/docs-writer")) && !existsSync(h.at(".claude/kenji-hooks")), "the pack is still there after a new install and uninstall");
    expect(h.kept(".claude/skills/research/SKILL.md").includes(MINE), "the copy of the user's skill is gone");
  });
}

test("no record and no install: an uninstall takes nothing by name", async (h, expect) => {
  h.put(".claude/skills/research/SKILL.md", MINE);
  h.put(".claude/commands/commit.md", "my own command\n");
  const before = h.tree();
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall with no install removed files");
  // The same after a finished uninstall, when it is run a second time.
  await h.run("--claude", ...CORE);
  await h.run("--uninstall", "--yes");
  await h.run("--uninstall", "--yes");
  h.same(before, "a second uninstall removed files");
  expect(!existsSync(h.at(".kenji")), "a .kenji folder was left");
});

test("no record beside an older install: what differs is copied first", async (h, expect) => {
  await h.run("--claude", "--codex", ...CORE);
  rmSync(h.at(".kenji"), { recursive: true });
  h.put(".claude/skills/research/SKILL.md", MINE);
  h.put(".codex/AGENTS.md", `${h.text(".codex/AGENTS.md")}\nmy own rule at the end\n`);
  await h.run("--uninstall", "--yes");
  expect(!existsSync(h.at(".claude/skills/research")), "the older install is still there");
  expect(h.kept(".claude/skills/research/SKILL.md")[0] === MINE, "an edited skill was removed without a copy");
  expect(h.text(".codex/AGENTS.md") === "\nmy own rule at the end\n", "AGENTS.md is not just the rule the user added");
  expect(!h.kept("docs-writer/SKILL.md").length, "an unchanged pack skill was copied too");
});

test("an older install without a record, updated and removed", async (h, expect) => {
  await h.run("--claude", ...CORE);
  rmSync(h.at(".kenji"), { recursive: true });
  h.put(".claude/skills/research/SKILL.md", "an older release's text\n");
  await h.run("--claude", ...CORE);
  await h.run("--uninstall", "--yes");
  expect(!existsSync(h.at(".claude/skills/research")), "uninstall put the older release's skill back");
  expect(h.kept("research/SKILL.md")[0] === "an older release's text\n", "what the update replaced was not kept");
});

test("a record from 2.22.0: extra files in a folder that was there before stay", async (h, expect) => {
  await h.run("--claude", ...CORE);
  h.put(".claude/skills/research/my-notes.md", "mine\n");
  const l = h.ledger();
  l.paths[h.at(".claude/skills/research")] = { kind: "item", existed: true };
  h.put(LEDGER, JSON.stringify(l));
  await h.run("--uninstall", "--yes");
  const left = Object.keys(h.tree()).filter((k) => k.startsWith(".claude/skills/research/"));
  expect(left.join() === ".claude/skills/research/,.claude/skills/research/my-notes.md", `left in the folder: ${left.join(", ")}`);
});

for (const recorded of [false, true]) {
  test(`--clean, --restore, --uninstall (${recorded ? "over a recorded install" : "first install"})`, async (h, expect) => {
    h.put(".claude/skills/research/SKILL.md", MINE);
    h.put(".claude/skills/other/SKILL.md", "my other skill\n");
    if (recorded) await h.run("--claude", ...CORE);
    h.put(".claude/skills/late/SKILL.md", "added later\n");
    await h.run("--claude", "--clean", ...CORE);
    expect(!existsSync(h.at(".claude/skills/other")), "fixture: --clean kept the user's skill");
    await h.run("--restore", "--claude");
    await h.run("--uninstall", "--claude", "--yes");
    expect(h.text(".claude/skills/research/SKILL.md") === MINE, "uninstall took the user's skill that --restore had put back");
    expect(h.text(".claude/skills/other/SKILL.md") === "my other skill\n" && h.text(".claude/skills/late/SKILL.md") === "added later\n", "a restored skill is gone");
    if (recorded) expect(!existsSync(h.at(".claude/skills/docs-writer")), "uninstall left this pack's skills behind");
  });
}

test("two installers at once", async (h, expect) => {
  h.put(".claude/skills/research/SKILL.md", MINE);
  const before = h.tree();
  // A run that is alive has the lock.
  h.put(".kenji/install.lock", `${process.pid} now`);
  const locked = h.tree();
  for (const args of [["--claude", ...CORE], ["--uninstall", "--yes"]]) {
    const r = await h.start(args);
    expect(r.status === 1 && r.stderr.includes("Another run of this installer"), `${args[0]} did not stop at the lock (exit ${r.status}): ${r.stderr}`);
  }
  h.same(locked, "a run that found the lock changed files");
  // One that is not (Windows and Linux give no process this number).
  h.put(".kenji/install.lock", "2147483646 long ago");
  const both = await Promise.all([h.start(["--claude", ...CORE]), h.start(["--gemini", ...CORE])]);
  expect(both.some((r) => r.status === 0), `neither run finished: ${both.map((r) => r.stderr).join(" | ")}`);
  for (const r of both) expect(r.status === 0 || r.stderr.includes("Another run of this installer"), `a second run failed in another way: ${r.stderr}`);
  await h.run("--claude", ...CORE);
  await h.run("--gemini", ...CORE);
  await h.run("--uninstall", "--yes");
  h.same(before, "after two runs at once, uninstall did not put the home back");
});

test("rules the user added to the generated file", async (h, expect) => {
  await h.run("--codex", ...CORE);
  const ours = h.text(".codex/AGENTS.md");
  h.put(".codex/AGENTS.md", `${ours}\nadded before an update\n`);
  await h.run("--codex", ...CORE);
  expect(h.text(".codex/AGENTS.md").endsWith(ours) && h.text(".codex/AGENTS.md").includes("added before an update"), "the update dropped the user's text, or changed the rules");
  h.put(".codex/AGENTS.md", `${h.text(".codex/AGENTS.md")}\nadded after the update\n`);
  await h.run("--uninstall", "--yes");
  const left = h.text(".codex/AGENTS.md");
  expect(left.includes("added before an update") && left.includes("added after the update"), "the user's rules did not stay in the file");
  expect(!left.includes("Generated by kenji"), "the pack's rules are still in the file");
});

// What an update merged into settings.json stays the user's.
for (const had of [false, true]) {
  test(`settings changed between two installs (${had ? "a file of the user's" : "none before"})`, async (h, expect) => {
    if (had) {
      h.put(".claude/settings.json", '{\n\t"theme": "dark"\n}\n');
      h.put(".cursor/hooks.json", '{"version":1,"hooks":{"stop":[{"command":"node mine.mjs"}]}}');
    }
    await h.run("--claude", "--cursor", ...CORE);
    const edit = (rel, change) => { const j = JSON.parse(h.text(rel)); change(j); h.put(rel, `${JSON.stringify(j, null, 2)}\n`); };
    edit(".claude/settings.json", (j) => { j.env = { X: "added" }; });
    edit(".cursor/hooks.json", (j) => { j.hooks.afterFileEdit = [{ command: "node added.mjs" }]; });
    await h.run("--claude", "--cursor", ...CORE);
    await h.run("--uninstall", "--yes");
    const settings = JSON.parse(h.text(".claude/settings.json") ?? "{}");
    expect(JSON.stringify(settings) === JSON.stringify(had ? { theme: "dark", env: { X: "added" } } : { env: { X: "added" } }), `settings.json after uninstall: ${JSON.stringify(settings)}`);
    const hooks = JSON.parse(h.text(".cursor/hooks.json") ?? "{}");
    expect(hooks.hooks?.afterFileEdit?.length === 1 && (hooks.hooks.stop?.length ?? 0) === (had ? 1 : 0), `hooks.json after uninstall: ${JSON.stringify(hooks)}`);
  });
}

// Skills folders that are one folder under two names.
for (const [label, real, link, installs] of [
  ["Claude's to the shared one", ".agents/skills", ".claude/skills", [["--all"]]],
  ["Claude's to the shared one, in two runs", ".agents/skills", ".claude/skills", [["--codex"], ["--claude"]]],
  ["the shared one to Claude's", ".claude/skills", ".agents/skills", [["--claude", "--codex"]]],
  ["Antigravity's to the shared one", ".agents/skills", ".gemini/config/skills", [["--codex", "--antigravity"]]],
]) {
  test(`linked skills folders: ${label}`, async (h, expect) => {
    h.put(`${real}/research/SKILL.md`, MINE);
    h.put(`${real}/research/notes.md`, "mine\n");
    mkdirSync(dirname(h.at(link)), { recursive: true });
    symlinkSync(h.at(real), h.at(link), process.platform === "win32" ? "junction" : "dir");
    const before = h.tree();
    for (const args of installs) await h.run(...args, ...CORE);
    await h.run(...installs[0], ...CORE);
    if (label === "the shared one to Claude's") {
      await h.run("--uninstall", "--claude", "--yes");
      expect(existsSync(h.at(".agents/skills/docs-writer/SKILL.md")), "removing Claude Code took the skills Codex still uses");
      expect(h.text(`${real}/research/SKILL.md`) !== MINE, "removing Claude Code replaced a skill Codex still uses");
    }
    await h.run("--uninstall", "--yes");
    h.same(before, "uninstall");
  });
}

test("skills folders linked to each other after the install", async (h, expect) => {
  h.put(".claude/skills/research/SKILL.md", `${MINE}claude\n`);
  h.put(".agents/skills/research/SKILL.md", `${MINE}agents\n`);
  await h.run("--claude", "--codex", ...CORE);
  rmSync(h.at(".claude/skills"), { recursive: true });
  symlinkSync(h.at(".agents/skills"), h.at(".claude/skills"), process.platform === "win32" ? "junction" : "dir");
  const r = await h.run("--uninstall", "--yes");
  const all = Object.values(h.tree());
  for (const own of ["claude", "agents"]) expect(all.includes(`${MINE}${own}\n`), `the user's skill from ~/.${own} is nowhere`);
  expect(r.stdout.includes("your own copy of it stays in"), "uninstall did not say where the other copy is");
});

test("--clean where the skills folder is a link", async (h, expect) => {
  h.put("shared/mine/SKILL.md", "mine\n");
  mkdirSync(h.at(".claude"));
  symlinkSync(h.at("shared"), h.at(".claude/skills"), process.platform === "win32" ? "junction" : "dir");
  await h.run("--claude", ...CORE);
  const before = h.tree();
  const r = await h.start(["--claude", "--clean", ...CORE]);
  expect(r.status === 1 && r.stderr.includes("is a link to"), `--clean went on over a linked folder (exit ${r.status}): ${r.stderr}`);
  h.same(before, "a refused --clean changed files");
  await h.run("--uninstall", "--yes");
  expect(Object.keys(treeOf(h.at("shared"))).join() === "mine/,mine/SKILL.md", "uninstall left the pack in the linked folder");
});

for (const extra of [[], ["--no-backup"]]) {
  test(`AGENTS.md is a link, edited between installs ${extra.join("")}`, async (h, expect) => {
    h.put("dotfiles/AGENTS.md", "# first rules\n");
    mkdirSync(h.at(".codex"));
    try { symlinkSync(h.at("dotfiles/AGENTS.md"), h.at(".codex/AGENTS.md"), "file"); } catch { console.log("  (not run: a file link needs a privilege on this Windows)"); return; }
    await h.run("--codex", ...extra, ...CORE);
    h.put("dotfiles/AGENTS.md", `${h.text("dotfiles/AGENTS.md")}\nmy later rule\n`);
    await h.run("--codex", ...extra, ...CORE);
    await h.run("--uninstall", "--yes");
    expect(h.text("dotfiles/AGENTS.md") === "# first rules\n\nmy later rule\n" && lstatSync(h.at(".codex/AGENTS.md")).isSymbolicLink(), `the user's rules, the edit, or the link did not stay: ${h.text("dotfiles/AGENTS.md")}`);
  });
}

test("an older install of the skills alone, without a record", async (h, expect) => {
  await h.run("--claude", "--only", "skills", ...CORE);
  rmSync(h.at(".kenji"), { recursive: true });
  for (const name of ["research", "docs-writer"]) h.put(`.claude/skills/${name}/SKILL.md`, "an older release's text\n");
  h.put(".claude/skills/research/references/old.md", "an older release's page\n");
  const r = await h.run("--claude", "--only", "skills", ...CORE);
  expect(!r.stdout.includes("of yours"), "the older release's skills were called the user's");
  await h.run("--uninstall", "--yes");
  const left = Object.keys(h.tree()).filter((k) => k.startsWith(".claude/skills/") && !k.endsWith("/"));
  expect(!left.length, `uninstall left ${left.join(", ")}`);
});

test("a link added to a replaced skill, and edits under --no-backup", async (h, expect) => {
  h.put("outside/a.md", "outside\n");
  h.put(".claude/skills/research/SKILL.md", MINE);
  await h.run("--claude", "--gemini", "--no-backup", ...CORE);
  symlinkSync(h.at("outside"), h.at(".claude/skills/research/later"), process.platform === "win32" ? "junction" : "dir");
  h.put(".gemini/commands/research.toml", 'description = "edited"\n');
  h.put(".gemini/GEMINI.md", `${h.text(".gemini/GEMINI.md")}\nmy rule\n`);
  await h.run("--claude", "--gemini", "--no-backup", ...CORE);
  await h.run("--uninstall", "--yes");
  expect(h.text(".claude/skills/research/later/a.md") === "outside\n" && h.text(".claude/skills/research/SKILL.md") === MINE, "the link the user added is gone");
  expect(h.kept("research.toml").length === 1 && h.kept("GEMINI.md")[0]?.includes("my rule"), "an edited file was replaced without a copy");
});

test("the user's own skills under names this pack once used", async (h, expect) => {
  for (const base of [".claude", ".agents", ".cursor"]) h.put(`${base}/skills/grilling/SKILL.md`, "my own grilling\n");
  const before = h.tree();
  const r = await h.run("--claude", "--codex", "--cursor", ...CORE);
  for (const base of [".claude", ".agents", ".cursor"]) expect(h.text(`${base}/skills/grilling/SKILL.md`) === "my own grilling\n", `the install removed ${base}/skills/grilling`);
  expect(r.stdout.includes("was not installed by this pack"), "the install did not say why it stays");
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall");
});

test("a skill of the user's in ~/.cursor/skills, which a Cursor install empties of pack names", async (h) => {
  h.put(".cursor/skills/research/SKILL.md", MINE);
  h.put(".cursor/skills/canvas/SKILL.md", "my own canvas\n");
  const before = h.tree();
  await h.run("--cursor", "--no-backup", ...CORE);
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall");
});

// A pack skill goes, and the user writes their own under its name.
for (const [label, install, takeAway] of [
  ["--prune", ["--claude", "--profile", "all"], (h) => h.run("--claude", "--prune", ...CORE)],
  ["--clean with a smaller profile", ["--claude", "--profile", "all"], (h) => h.run("--claude", "--clean", ...CORE)],
  ["deleted by hand", ["--claude", "--profile", "all"], (h) => rmSync(h.at(".claude/skills/audit-ux"), { recursive: true })],
]) {
  test(`a new skill of the user's where a pack skill was (${label})`, async (h, expect) => {
    await h.run(...install);
    await takeAway(h);
    expect(!existsSync(h.at(".claude/skills/audit-ux")), "fixture: the pack skill is still there");
    h.put(".claude/skills/audit-ux/SKILL.md", MINE);
    await h.run("--uninstall", "--yes");
    expect(h.text(".claude/skills/audit-ux/SKILL.md") === MINE || h.kept("audit-ux/SKILL.md").includes(MINE), "uninstall removed it without a copy");
    h.put(".claude/skills/audit-ux/SKILL.md", MINE);
    const before = h.tree();
    await h.run(...install);
    await h.run("--uninstall", "--yes");
    h.same(before, "install and uninstall over it");
  });
}

test("files the user adds to and edits in installed skills", async (h, expect) => {
  h.put(".claude/skills/research/SKILL.md", MINE);
  h.put(".claude/skills/research/notes.md", "first notes\n");
  await h.run("--claude", ...CORE);
  h.put(".claude/skills/research/notes.md", "newer notes\n");
  h.put(".claude/skills/research/new.md", "added\n");
  h.put(".claude/skills/docs-writer/mine.md", "added to a pack skill\n");
  h.put(".claude/skills/test-unit/SKILL.md", "edited pack skill\n");
  const r = await h.run("--claude", ...CORE);
  expect(r.stdout.includes("test-unit") && h.kept("test-unit/SKILL.md").includes("edited pack skill\n"), "the update replaced an edited pack file without a copy");
  h.put(".claude/skills/test-unit/SKILL.md", "edited again\n");
  await h.run("--uninstall", "--yes");
  expect(h.text(".claude/skills/research/SKILL.md") === MINE, "the user's SKILL.md did not come back");
  expect(h.text(".claude/skills/research/notes.md") === "newer notes\n" && h.text(".claude/skills/research/new.md") === "added\n", "what the user wrote after the install is gone");
  expect(h.text(".claude/skills/docs-writer/mine.md") === "added to a pack skill\n" && !existsSync(h.at(".claude/skills/docs-writer/SKILL.md")), "a pack skill with a file of the user's in it");
  expect(!existsSync(h.at(".claude/skills/test-unit")) && h.kept("test-unit/SKILL.md").includes("edited again\n"), "an edited pack skill went without a copy, or stayed");
});

test("files the user added, then --link", async (h, expect) => {
  await h.run("--claude", ...CORE);
  h.put(".claude/skills/research/mine.md", "added\n");
  await h.run("--claude", "--link", ...CORE);
  expect(h.kept("research/mine.md")[0] === "added\n", "--link removed the user's file without a copy");
  await h.run("--uninstall", "--yes");
  expect(existsSync(join(repoRoot, "skills/research/SKILL.md")), "uninstall removed what a link pointed to");
});

test("a link inside a skill of the user's", async (h, expect) => {
  h.put("outside/web-search.md", "my file outside\n");
  h.put(".claude/skills/research/SKILL.md", MINE);
  symlinkSync(h.at("outside"), h.at(".claude/skills/research/references"), process.platform === "win32" ? "junction" : "dir");
  const before = h.tree();
  await h.run("--claude", ...CORE);
  expect(h.text("outside/web-search.md") === "my file outside\n", "the install wrote through the link");
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall");
});

test("--clean stopped during its backup, and skills added after it", async (h, expect) => {
  h.put(".claude/skills/mine/SKILL.md", "mine\n");
  await h.run("--claude", "--clean", ...CORE);
  h.put(".claude/.kenji-backups/9999-01-01.partial/skills/other/SKILL.md", "half a backup\n");
  h.put(".claude/skills/after/SKILL.md", "added after\n");
  await h.run("--restore", "--claude");
  expect(h.text(".claude/skills/mine/SKILL.md") === "mine\n", "--restore took the unfinished backup");
  expect(h.kept("skills/after/SKILL.md")[0] === "added after\n", "--restore removed a newer skill without a copy");
});

test("a --clean backup made by 2.22.0", async (h, expect) => {
  await h.run("--claude", ...CORE);
  h.put(".claude/skills/mine/SKILL.md", "mine\n");
  await h.run("--claude", "--clean", ...CORE);
  const l = h.ledger();
  delete l.cleaned;
  h.put(LEDGER, JSON.stringify(l));
  await h.run("--restore", "--claude");
  await h.run("--uninstall", "--yes");
  expect(!existsSync(h.at(".claude/skills/docs-writer")), "uninstall left the pack's skills");
  expect(h.text(".claude/skills/mine/SKILL.md") === "mine\n", "the user's skill is gone");
});

test("no hooks installed, record damaged, installed again", async (h, expect) => {
  await h.run("--claude", "--only", "skills", ...CORE);
  h.put(LEDGER, "{");
  await h.run("--claude", "--only", "skills", ...CORE);
  await h.run("--uninstall", "--yes");
  expect(!existsSync(h.at(".claude/skills/docs-writer")), "uninstall put the pack's own skills back as the user's");
});

test("a backup of an edited AGENTS.md made by 2.22.0", async (h, expect) => {
  await h.run("--codex", ...CORE);
  h.put(".codex/AGENTS.md.bak-old", `${h.text(".codex/AGENTS.md")}\nmy rule\n`);
  const l = h.ledger();
  l.paths[h.at(".codex/AGENTS.md.bak-old")] = { kind: "backup", existed: false, backupOf: h.at(".codex/AGENTS.md") };
  h.put(LEDGER, JSON.stringify(l));
  await h.run("--uninstall", "--yes");
  expect(h.text(".codex/AGENTS.md.bak-old")?.includes("my rule"), "uninstall removed the only copy of the user's rules");
});

test("no record, and a link of the user's under a pack name", async (h) => {
  h.put("elsewhere/SKILL.md", "mine\n");
  mkdirSync(h.at(".claude/skills"), { recursive: true });
  symlinkSync(h.at("elsewhere"), h.at(".claude/skills/research"), process.platform === "win32" ? "junction" : "dir");
  const before = h.tree();
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall");
});

test("a write cut short beside the file a link points to", async (h, expect) => {
  h.put("dotfiles/settings.json", '{"theme":"dark"}\n');
  mkdirSync(h.at(".claude"));
  try { symlinkSync(h.at("dotfiles/settings.json"), h.at(".claude/settings.json"), "file"); } catch { console.log("  (not run: a file link needs a privilege on this Windows)"); return; }
  const before = h.tree();
  await h.run("--claude", ...CORE);
  expect(lstatSync(h.at(".claude/settings.json")).isSymbolicLink(), "the install replaced the link by a file");
  h.put("dotfiles/settings.json.kenji-tmp", "{ half");
  await h.run("--uninstall", "--yes");
  h.same(before, "uninstall over a linked settings.json");
});

test("an empty file of the user's under a pack name, install stopped before its copy", async (h, expect) => {
  await h.run("--claude", ...CORE);
  h.put(".claude/agents/debugger.md", "");
  const l = h.ledger();
  l.paths[h.at(".claude/agents/debugger.md")] = { kind: "item", existed: true, pending: true, src: "agents/debugger.md" };
  h.put(LEDGER, JSON.stringify(l));
  await h.run("--uninstall", "--yes");
  expect(h.text(".claude/agents/debugger.md") === "", "an empty file of the user's passed as a cut-off copy of the pack's");
});

const failures = [];
const queue = [...cases];
await Promise.all(Array.from({ length: Math.max(2, Math.min(4, availableParallelism() >> 1)) }, async () => {
  for (let c = queue.shift(); c; c = queue.shift()) {
    const { name, fn } = c;
    const expect = (ok, message) => { if (!ok) failures.push(`${name}: ${message}`); };
    const h = homeFor(expect);
    try { await fn(h, expect); } catch (err) { failures.push(`${name}: ${err.stack}`); }
    rmSync(h.root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}));
if (failures.length) {
  console.error(`✗ user file tests failed (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`✓ user file tests passed (${cases.length} cases).`);
