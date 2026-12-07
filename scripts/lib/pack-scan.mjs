/**
 * FILE: pack-scan.mjs
 * PURPOSE: What the pack's text asks an agent to run, read from the text
 * itself. Used by check-launchers.mjs (the whole pack) and
 * build-directory-plugin.mjs (the Claude directory folder).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** Tools the skills download with npx. One version each, so a hijacked or broken release does not reach users on its own. */
export const PINS = {
  "@langfuse/cli": "1.4.0",
  "@lhci/cli": "0.16.1",
  "@playwright/cli": "0.1.25",
  "bundle-phobia-cli": "0.15.0",
  "npm-check-updates": "23.1.1",
  "source-map-explorer": "2.5.3",
};

/**
 * Commands whose npm package of the same name is something else. Without a local install, plain `npx <name>` downloads that stranger's
 * package; `npx --no <name>` runs the project's own copy or stops.
 */
export const NOT_THE_PACKAGE = new Set(["tsc", "cap", "email", "changeset"]);

export const walkFiles = (dir) =>
  readdirSync(dir).sort().flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walkFiles(p) : [p];
  });

export const readText = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

/** Every package-launcher call in a text: { line, name, version, local }. */
export function launchers(text) {
  const out = [];
  text.split("\n").forEach((l, i) => {
    for (const m of l.matchAll(/\b(?:npx|bunx|pnpm dlx|yarn dlx|npm exec|uvx|pipx run|uv run)\s+((?:-{1,2}[a-z-]+(?:=\S+)?\s+)*)(@?[a-z0-9][\w./-]*(?:@[\w.^~*-]+)?)/gi)) {
      const spec = m[2].replace(/[.,;:]+$/, "");
      const at = spec.lastIndexOf("@");
      out.push({
        line: i + 1,
        name: at > 0 ? spec.slice(0, at) : spec,
        version: at > 0 ? spec.slice(at + 1) : "",
        local: /(^|\s)--no(-install)?(\s|$)/.test(m[1]),
      });
    }
  });
  return out;
}

// ---- disclosure --------------------------------------------------------------
// One row per kind of thing a skill can ask an agent to do beyond reading and
// editing the repo. `cmd` names the shell commands and `mcp` the MCP servers the
// row accounts for; unclassified() fails on any it does not know.
const ACTIONS = [
  { what: "push commits with `git push`", re: /\bgit push\b/ },
  { what: "open and update pull requests with the GitHub CLI (`gh`)", re: /\bgh (pr|run|api|issue|release|repo)\b/, cmd: ["gh"] },
  { what: "publish packages with `npm publish`", re: /\bnpm publish\b/ },
  { what: "install, update or audit dependencies (npm, pip, cargo, go, bundler)", re: /\b(npm|pnpm) (install|i|ci|update|audit)\b|\bpip(-audit)? |\bcargo (update|audit)\b|\bgovulncheck\b|\bnpm-check-updates\b/, cmd: ["pip", "pip-audit", "govulncheck", "bundle"] },
  { what: `download and run npm tools with \`npx\`, each at a fixed version (${Object.keys(PINS).map((n) => `\`${n}\``).join(", ")})`, re: new RegExp(Object.keys(PINS).map((n) => `${n}@\\d`).join("|")), cmd: ["npx"] },
  { what: "drive a real browser with `playwright-cli`, and keep its sign-ins in a profile folder under your home folder", re: /playwright-cli|\$PW\b/, cmd: ["$PW"] },
  { what: "control an Android device or emulator with `adb`", re: /\badb\b/, cmd: ["adb"] },
  { what: "send requests to your app or site with `curl`", re: /\bcurl\b/, cmd: ["curl"] },
  { what: "send test attacks (injection, access-control and login probes) to an app you own or are authorized to test", re: /\bRT-TEST-|injection probes/i },
  { what: "query or change a Supabase project, through its MCP server if you connected it or the `supabase` CLI", re: /\bsupabase:|\bexecute_sql\b|\bapply_migration\b|\bsupabase (db|migration|gen)\b/, cmd: ["supabase"], mcp: ["supabase"] },
  { what: "read Sentry issues, through its MCP server if you connected it", re: /\bsentry:|\bsearch_issues\b|\bSeer\b/, mcp: ["sentry"] },
  { what: "use a Langfuse project: read its traces, scores and prompts, and create prompt versions", re: /@langfuse\/cli|\blangfuse:/i, mcp: ["langfuse"] },
  { what: "read `.env` files: which variables exist, and test sign-ins kept there", re: /\.env\b/ },
  { what: "check a live deployment, and roll it back if it fails", re: /\broll(s|ed)? ?back\b|\brollback\b/i },
  { what: "look up current docs (web search and fetch, or the Context7 and Firecrawl MCP servers if you connected them)", re: /WebFetch|WebSearch|context7|firecrawl/i, mcp: ["context7", "firecrawl"] },
  { what: "save a summary of the current conversation to your system's temp folder, when you ask for a handoff", re: /handoff (document|doc|file)[\s\S]*\btemp\b/i },
  { what: "write progress files in the repo (`.cursor/*-state.md`)", re: /\.cursor\/[a-z-]*state\.md/ },
];
// The project's own tools and plain shell: running them is what any coding agent does.
const LOCAL_COMMANDS = new Set(["cargo", "cat", "cd", "do", "done", "echo", "find", "git", "go", "grep", "head", "ls", "make", "mkdir", "mypy", "node", "npm", "pnpm", "pytest", "python", "rg", "ruff", "sort", "tail", "while", "xargs", "yarn"]);
const KNOWN_COMMANDS = new Set([...LOCAL_COMMANDS, ...ACTIONS.flatMap((a) => a.cmd ?? [])]);
const KNOWN_MCP = new Set(ACTIONS.flatMap((a) => a.mcp ?? []));

/** units: [{ name, text }]. Returns [{ what, users }] for the actions some unit asks for. */
export function disclosure(units) {
  return ACTIONS.map(({ what, re }) => ({ what, users: units.filter((u) => re.test(u.text)).map((u) => u.name) })).filter((a) => a.users.length);
}

/** Shell commands in bash blocks, and `server:tool` MCP calls, that no row above accounts for. */
export function unclassified(text) {
  const out = new Set();
  for (const block of text.matchAll(/^ *(`{3,})(?:bash|sh|shell)\n([\s\S]*?)^ *\1 *$/gm)) {
    let heredoc = null;
    let inQuote = false;
    for (const line of block[2].split("\n")) {
      if (heredoc) { if (line.trim() === heredoc) heredoc = null; continue; }
      const wasInQuote = inQuote;
      if (((line.replace(/\\"/g, "").match(/"/g) ?? []).length) % 2) inQuote = !inQuote;
      if (wasInQuote) continue;
      heredoc = line.match(/<<-?\s*['"]?(\w+)['"]?/)?.[1] ?? null;
      const bare = line.replace(/(^|\s)#.*$/, "").replace(/"[^"]*"|'[^']*'/g, "Q");
      for (const part of bare.split(/&&|;/)) {
        const word = part.trim().replace(/^(?:[A-Za-z_]\w*=\S*\s*)+/, "").split(/\s+/)[0];
        if (/^[a-z$][\w$.-]*$|^\$PW$/.test(word) && !KNOWN_COMMANDS.has(word)) out.add(`command \`${word}\``);
      }
    }
  }
  for (const m of text.matchAll(/`?\b([a-z][a-z0-9]+):([a-z]+(?:[_-][a-z]+)+)\(/g)) if (!KNOWN_MCP.has(m[1])) out.add(`MCP call \`${m[1]}:${m[2]}\``);
  for (const m of text.matchAll(/\bmcp__([a-z0-9-]+)__/g)) if (!KNOWN_MCP.has(m[1])) out.add(`MCP server \`${m[1]}\``);
  return [...out];
}
