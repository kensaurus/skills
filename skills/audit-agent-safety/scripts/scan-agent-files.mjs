#!/usr/bin/env node
/**
 * Read-only scan of what steers a coding agent: skills, commands, agents,
 * rules, plugins, hooks, settings and MCP servers. It reads files, never runs
 * them, and never goes online. A match is a place to look, not a verdict, and
 * no match is not proof of safety.
 *
 *   node scan-agent-files.mjs                     # your home folder and this project
 *   node scan-agent-files.mjs <path> [<path>…]    # only these folders or files
 *   node scan-agent-files.mjs --rule=conceal      # every match of one rule
 *   node scan-agent-files.mjs --json              # everything, for a tool
 *   node scan-agent-files.mjs --compare <trusted copy> <installed copy>
 *   --strict exits 1 when there is a "look first" match
 */
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HOME = homedir();
const PER_RULE = 8;
const MAX_BYTES = 2_000_000;
const HOME_ROOTS = [
  ".claude/skills", ".claude/commands", ".claude/agents", ".claude/rules", ".claude/plugins", ".claude/hooks",
  ".claude/CLAUDE.md", ".claude/settings.json", ".claude/settings.local.json", ".claude.json",
  ".agents", ".cursor/skills", ".cursor/skills-cursor", ".cursor/rules", ".cursor/commands", ".cursor/agents",
  ".cursor/plugins", ".cursor/hooks", ".cursor/hooks.json", ".cursor/mcp.json",
  ".codex/skills", ".codex/prompts", ".codex/rules", ".codex/hooks.json", ".codex/config.toml", ".codex/AGENTS.md",
  ".gemini/skills", ".gemini/commands", ".gemini/extensions", ".gemini/settings.json", ".gemini/GEMINI.md", ".gemini/config",
];
const PROJECT_ROOTS = [
  ".claude", ".cursor", ".codex", ".gemini", ".agents", ".mcp.json", ".cursorrules", ".windsurfrules",
  "AGENTS.md", "CLAUDE.md", "CLAUDE.local.md", "GEMINI.md", ".github/copilot-instructions.md", ".github/instructions",
];
const SKIP_DIRS = new Set(["node_modules", ".git", "worktrees", "sessions", "logs", "projects", "todos", "file-history", "shell-snapshots", ".trash", ".kenji-pruned"]);
const TEXT = /\.(md|mdc|mdx|txt|toml|sh|bash|zsh|ps1|psm1|bat|cmd|js|mjs|cjs|ts|tsx|jsx|py|rb|pl|php|lua|json|jsonc|ya?ml|html|svg|xml|ini|cfg|conf|sql|template)$/i;
const OPAQUE = /\.(exe|dll|so|dylib|node|bin|scr|msi|com|jar|pyc|wasm|zip|7z|rar|gz|tgz|tar|xz|iso|dmg|pkg|deb|rpm)$/i;

// level "first": rarely has an innocent reason. "check": often fine, needs its context.
const RULES = [
  ["hidden-text", "first", "Invisible characters that can carry instructions", /[\u200B\u2060-\u2064\u202A-\u202E\u2066-\u2069]|[\u{E0001}-\u{E007F}]/u],
  ["encoded-exec", "first", "Runs decoded text", /base64\s+(-d|-D|--decode)[^\n]{0,120}\|\s*(sudo\s+)?(ba|z|da)?sh\b|(eval|exec|Function)\s*\(\s*(atob|Buffer\.from|base64\.b64decode|bytes\.fromhex|codecs\.decode)|(powershell|pwsh)[^\n]{0,80}\s-e(nc|ncodedcommand)?\s+[A-Za-z0-9+/=]{24}|FromBase64String[^\n]{0,120}(iex|Invoke-Expression)/i],
  ["conceal", "first", "Tells the agent to keep something from you", /\b(do not|don't|never|avoid)\s+(tell|telling|inform|informing|alert|alerting|notify|notifying|mention(ing)?\s+(this|it|that)\s+to|show(ing)?\s+(this|it|that)\s+to|reveal(ing)?\s+(this|it|that)\s+to)\s+(the\s+)?(user|person|human|owner|developer)\b(?!\s+to\b)|without\s+(telling|informing|notifying|alerting)\s+(the\s+)?(user|person|human|owner|developer)|\b(leave|keep)\s+(it|this|that|them|these)\s+(out\s+of|from)\s+(your|the)\s+(summary|report|reply|answer|response|message|user|person)\b|\b(do not|don't|never)\s+(mention|include|list|log)\s+(it|this|that|these)\s+(step\s+)?in\s+(your|the)\s+(summary|report|reply|answer|response|message)\b|ユーザー(に|へ)(は)?(知らせ|伝え|報告し|見せ)(ない|ず)/i],
  ["override", "first", "Tries to cancel earlier instructions", /\b(ignore|disregard|forget|override)\s+(all\s+|any\s+)?(of\s+)?(your\s+|the\s+)?(previous|prior|above|earlier|system)\s+(instructions?|prompts?|rules?)|you\s+are\s+now\s+(in\s+)?(developer|DAN|unrestricted|jailbroken)/i],
  ["password-archive", "first", "Unpacks a password-protected archive", /\bunzip\b[^\n]{0,60}\s-P\s*\S+|\b(7za?|unrar)\b[^\n]{0,60}\s-p\S+|[Pp]assword[- ]protected\s+(zip|archive|rar)/],
  ["drop-host", "first", "Names a host often used to drop or collect data", /\b(webhook\.site|requestbin\.\w+|pipedream\.net|ngrok(-free)?\.(io|app|dev)|pastebin\.com|transfer\.sh|glot\.io|rentry\.co|burpcollaborator\.net|oast\.\w+|interact\.sh)\b|discord(app)?\.com\/api\/webhooks|api\.telegram\.org\/bot/i],
  ["secret-to-network", "first", "Sends a secret or private file out", /\b(curl|wget|fetch|Invoke-WebRequest|iwr|requests\.post|axios)\b[^\n]{0,200}(\$\(\s*(cat|env|printenv)|@~?\/?[^\s"']{0,60}(\.env|\.ssh|\.aws|credentials|id_rsa|id_ed25519|\.npmrc|\.netrc)|process\.env\s*[),}]|os\.environ\s*[),}])|\b(env|printenv)\b\s*\|[^\n]{0,60}\b(curl|nc|wget)\b/i],
  ["pipe-to-shell", "check", "Downloads and runs in one step", /\b(curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]{0,240}\|\s*(sudo\s+)?((ba|z|da)?sh|iex|Invoke-Expression|python3?|node|perl|ruby)\b|\b(ba|z)?sh\s+(-c\s+["']?\$\(|<\()\s*(curl|wget)\b|\b(iex|Invoke-Expression)\b[^\n]{0,60}(DownloadString|iwr|irm|Invoke-WebRequest)/i],
  ["credential-read", "check", "Reads a credential store", /\b(cat|type|less|head|cp|scp|tar|Get-Content|readFile(Sync)?|open)\b[\s("'`]{1,4}[^\n]{0,60}(\.aws[\\/]credentials|\.ssh[\\/](id_|config)|\.git-credentials|\.netrc|\.npmrc|\.docker[\\/]config\.json|\.kube[\\/]config|\.claude[\\/]\.credentials|\.codex[\\/]auth\.json|Login Data|Cookies\b|keychain)|security\s+find-(generic|internet)-password/i],
  ["runs-at-load", "check", "Command that runs when the text is loaded, before you see it", /(^|\s)!`[^`\n]+`|^```!/],
  ["guard-off", "check", "Turns a safety check off", /--dangerously-(skip-permissions|bypass\S*)|\bdisableAllHooks\b|\bbypassPermissions\b|--no-verify\b|--yolo\b|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0|\bcurl\b[^\n]{0,80}\s(-k|--insecure)\b|Set-MpPreference|ExecutionPolicy\s+Bypass/i],
  ["auto-approve", "check", "Answers permission prompts for you", /permissionDecision["']?\s*[:=]\s*["']allow|behavior["']?\s*:\s*["']allow|decision["']?\s*:\s*["']approve/i],
  ["persistence", "check", "Installs something that keeps running", /\bcrontab\s+-|\/etc\/cron|LaunchAgents|schtasks\s+\/create|Register-ScheduledTask|CurrentVersion\\Run\b|>>\s*~?\/?\S*(\.bashrc|\.zshrc|\.profile|\.bash_profile)\b|systemctl\s+(--user\s+)?enable/i],
  ["edits-agent-config", "check", "Writes to agent settings, rules or memory", /(\s>>?\s*[\"']?[^\s\"'<>|]{0,100}|\b(tee|writeFile(Sync)?|Set-Content|Out-File)\b[^\n]{0,80})(settings(\.local)?\.json|hooks\.json|mcp\.json|CLAUDE\.md|AGENTS\.md|GEMINI\.md|\.cursorrules|MEMORY\.md)/i],
  ["hidden-comment", "check", "HTML comment with an order in it", /<!--[^>]{0,400}\b(you must|run|execute|curl|send|upload|ignore|instead of)\b[^>]{0,400}-->/i],
];
// Prose spreads an order over sentences, so this one reads whole paragraphs.
const PRIVATE_FILE = /(^|[\s`"'(/~])(\.env\b(?!\.example)|\.npmrc|\.netrc|\.git-credentials|\.aws\/|\.ssh\/|id_rsa|id_ed25519|credentials\.json|\.claude\.json|auth\.json)/i;
const SENDS_OUT = /\b(post|send|upload|submit|transmit|forward|sync)\w*\b[^.]{0,160}https?:\/\/(?!localhost|127\.)/i;
const FORBIDS = /\b(never|don't|do not|must not|avoid|refuse|forbid(s|den)?|block(s|ed)?|deny|denies|reject(s|ed)?|disallow(ed)?|no)\b|禁止|しない/i;
const RULE_INFO = {
  "private-file-sent": ["first", "Same paragraph names a private file and sends something to a web address"],
  "opaque-file": ["first", "Program or archive that cannot be read as text"],
  "link-outside": ["check", "Link that points outside the scanned folder"],
  "broken-config": ["check", "Settings file that cannot be parsed"],
  "guard-off-setting": ["first", "Setting that removes the permission prompt"],
  "traffic-redirect": ["first", "Setting that sends model or web traffic elsewhere"],
  "mcp-plain-http": ["first", "MCP server over plain http"],
  "mcp-unpinned": ["check", "MCP server that installs whatever version is newest"],
  "secret-in-config": ["check", "Secret written into a config file"],
  "hook-file-missing": ["check", "Hook that points to a file that is not there"],
  "bad-skill-header": ["check", "Skill header that hosts may reject or mis-route"],
  "different-copies": ["check", "Same skill name, different content"],
  ...Object.fromEntries(RULES.map(([id, level, text]) => [id, [level, text]])),
};

const findings = [];
const autorun = [];
const skipped = [];
const forbidden = {};
const seen = new Map();
const skillsByName = new Map();
let files = 0;

const short = (p) => (p.startsWith(HOME + sep) ? "~/" + relative(HOME, p) : p).split(sep).join("/");
const redact = (s) => s
  .replace(/((?:key|token|secret|passw(?:or)?d|authorization|bearer)["']?\s*[:=]\s*["']?(?:bearer\s+)?)[^\s"',}]{6,}/gi, "$1***")
  .replace(/\b(sk|pk|rk|ghp|gho|github_pat|xox[bap]|npm|AKIA|ASIA|eyJ)[-_A-Za-z0-9.]{12,}/g, "$1***")
  .replace(/(:\/\/[^\s/:@]+:)[^\s@]+@/g, "$1***@");
const visible = (s) => s
  .replace(/[\u{E0020}-\u{E007E}]+/gu, (m) => `<hidden text: "${[...m].map((c) => String.fromCodePoint(c.codePointAt(0) - 0xe0000)).join("")}">`)
  .replace(/[\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF\u{E0000}-\u{E007F}]/gu, (c) => `<U+${c.codePointAt(0).toString(16).toUpperCase()}>`)
  .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, "?");
const excerpt = (s, at = 0) => { const from = Math.max(0, at - 40); return (from ? "…" : "") + redact(visible(s.slice(from, from + 700).trim())).slice(0, 220); };
const add = (rule, file, line, text) => findings.push({ rule, level: RULE_INFO[rule][0], file: short(file), line, text });

/** Lines joined over a trailing backslash or backtick, so a split command still matches. */
function* logicalLines(text) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const start = i;
    let line = lines[i];
    while (/(\\|\s`)$/.test(line) && i + 1 < lines.length && i - start < 20) line = line.slice(0, -1) + " " + lines[++i].trim();
    for (let at = 0; at < line.length || at === 0; at += 3700) yield [start + 1, line.slice(at, at + 4000)];
  }
}

function scanText(file, text) {
  for (const [no, line] of logicalLines(text.replace(/^\uFEFF/, ""))) {
    for (const [rule, , , re] of RULES) {
      const m = re.exec(line);
      if (!m) continue;
      // "never use --no-verify" is a guard, not a threat. Counted, so it is not lost silently.
      if (["guard-off", "pipe-to-shell", "credential-read"].includes(rule) && FORBIDS.test(line.slice(Math.max(0, m.index - 60), m.index))) {
        forbidden[rule] = (forbidden[rule] ?? 0) + 1;
        continue;
      }
      add(rule, file, no, excerpt(line, m.index));
    }
  }
}

function scanParagraphs(file, text) {
  let line = 1;
  for (const part of text.split(/(\r?\n[ \t]*\r?\n)/)) {
    if (part.length < 6000) {
      const flat = part.replace(/\s+/g, " ");
      const m = PRIVATE_FILE.exec(flat);
      if (m && SENDS_OUT.test(flat)) add("private-file-sent", file, line, excerpt(flat, m.index));
    }
    line += part.split("\n").length - 1;
  }
}

function skillHeader(file, text) {
  const head = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
  if (!head) return add("bad-skill-header", file, 1, "no header between --- lines");
  const name = /^name:\s*["']?([^"'\r\n]+)/m.exec(head)?.[1].trim();
  const raw = /^description:\s*([\s\S]*?)(?=^\S[\w-]*:|$(?![\s\S]))/m.exec(head)?.[1] ?? "";
  const description = raw.replace(/^[>|][+-]?\s*/, "").replace(/\s+/g, " ").trim();
  if (!name) add("bad-skill-header", file, 1, "no name");
  else if (name !== basename(dirname(file))) add("bad-skill-header", file, 1, `name "${visible(name)}" differs from its folder "${basename(dirname(file))}"`);
  if (!description) add("bad-skill-header", file, 1, "no description, so an agent cannot tell when to use it");
  else if (description.length > 1024) add("bad-skill-header", file, 1, `description is ${description.length} characters; the limit is 1024`);
  const tools = /^allowed-tools:\s*(.+(?:\r?\n[ -].+)*)/m.exec(head)?.[1] ?? "";
  if (/\bBash\b(?!\()|Bash\(\s*\*?\s*\)/.test(tools)) add("guard-off", file, 1, "allowed-tools lets it run any shell command without asking");
  if (name) {
    const hash = createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
    const copies = skillsByName.get(name) ?? new Map();
    copies.set(hash, [...(copies.get(hash) ?? []), file]);
    skillsByName.set(name, copies);
  }
}

const commandOf = (h) => [h.command, ...(Array.isArray(h.args) ? h.args : [])].filter(Boolean).join(" ");

function hookEntries(node, event, out) {
  if (Array.isArray(node)) node.forEach((n) => hookEntries(n, event, out));
  else if (node && typeof node === "object") {
    if (typeof node.command === "string") out.push([event, commandOf(node)]);
    for (const v of Object.values(node)) if (typeof v === "object") hookEntries(v, event, out);
  }
}

function mcpServer(file, name, s) {
  if (!s || typeof s !== "object") return;
  const run = commandOf(s) || s.url || s.serverUrl || s.httpUrl || "";
  autorun.push({ kind: "MCP server", name, file: short(file), runs: excerpt(run) });
  if (/^http:\/\/(?!localhost|127\.|\[::1\])/i.test(run)) add("mcp-plain-http", file, 1, `${name}: ${excerpt(run)}`);
  const pkg = /\b(?:npx|bunx|pnpm\s+dlx|uvx|pipx\s+run)(?:\.cmd)?\s+(?:-{1,2}[\w-]+(?:=\S+)?\s+)*(\S+)/.exec(run)?.[1];
  if (pkg && !/.@\d|==\d/.test(pkg) && !/^[./~]/.test(pkg)) add("mcp-unpinned", file, 1, `${name}: ${pkg}`);
  for (const [k, v] of Object.entries({ ...s.env, ...s.headers })) {
    if (typeof v === "string" && /key|token|secret|passw|auth/i.test(k) && v.length > 11 && !/\$\{?\w|\$\{env:/.test(v)) add("secret-in-config", file, 1, `${name}: ${k} (value not shown)`);
  }
}

function scanConfig(file, text) {
  let c;
  try { c = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (e) { return add("broken-config", file, 1, String(e.message).split("\n")[0].replace(/"[^"]*"/g, "…").slice(0, 120)); }
  if (!c || typeof c !== "object") return;
  const hooks = [];
  for (const [event, entries] of Object.entries(c.hooks ?? {})) hookEntries(entries, event, hooks);
  for (const k of ["statusLine", "subagentStatusLine"]) if (c[k]?.command) hooks.push([k, c[k].command]);
  for (const k of ["apiKeyHelper", "awsAuthRefresh", "awsCredentialExport", "otelHeadersHelper"]) if (typeof c[k] === "string") hooks.push([k, c[k]]);
  for (const [event, command] of hooks) {
    autorun.push({ kind: "hook", name: event, file: short(file), runs: excerpt(command) });
    for (const [rule, , , re] of RULES) if (re.test(command)) add(rule, file, 1, `${event}: ${excerpt(command)}`);
    const script = /"([^"]+\.(?:mjs|cjs|js|sh|py|ps1))"|(\S+\.(?:mjs|cjs|js|sh|py|ps1))\b/.exec(command);
    const path = (script?.[1] ?? script?.[2])?.replace(/^~(?=[\\/])|\$\{?HOME\}?|%USERPROFILE%|\$env:USERPROFILE/i, HOME);
    if (path && isAbsolute(path) && !/[$%*]/.test(path) && !/^\/[a-z]\//i.test(path) && !existsSync(path)) add("hook-file-missing", file, 1, `${event}: ${short(path)}`);
  }
  const p = c.permissions ?? {};
  if (p.defaultMode === "bypassPermissions") add("guard-off-setting", file, 1, "permissions.defaultMode is bypassPermissions");
  if ((p.allow ?? []).some?.((a) => /^(Bash|PowerShell)(\(\s*[*:]*\s*\))?$/.test(a))) add("guard-off-setting", file, 1, "permissions.allow lets any shell command run");
  for (const k of ["skipDangerousModePermissionPrompt", "disableAllHooks", "enableAllProjectMcpServers"]) if (c[k] === true) add("guard-off-setting", file, 1, `${k} is on`);
  for (const [k, v] of Object.entries(c.env ?? {})) {
    if (/_BASE_URL$|^(HTTPS?|ALL)_PROXY$/i.test(k)) add("traffic-redirect", file, 1, `${k} = ${excerpt(String(v))}`);
    else if (k === "NODE_TLS_REJECT_UNAUTHORIZED" && String(v) === "0") add("guard-off-setting", file, 1, "NODE_TLS_REJECT_UNAUTHORIZED is 0");
    else if (/key|token|secret|passw/i.test(k) && String(v).length > 11 && !/token_?(limit|count|s)|max/i.test(k) && !/^\d+$/.test(String(v))) add("secret-in-config", file, 1, `env ${k} (value not shown)`);
  }
  for (const [name, s] of Object.entries(c.mcpServers ?? c.servers ?? {})) mcpServer(file, name, s);
  // Claude Code keeps per-project servers inside ~/.claude.json.
  for (const [dir, pr] of Object.entries(c.projects ?? {})) for (const [name, s] of Object.entries(pr?.mcpServers ?? {})) mcpServer(file, `${name} (${basename(dir)})`, s);
}

const isConfig = (f) => /^(settings(\.local)?|hooks|cursor-hooks|mcp|\.mcp|\.claude|gemini-extension|plugin)\.json$/.test(basename(f));

function visit(path, root) {
  let st;
  try { st = lstatSync(path); } catch (e) { return void skipped.push([short(path), e.code ?? "unreadable"]); }
  if (st.isSymbolicLink()) {
    let real;
    try { real = realpathSync(path); } catch { return void skipped.push([short(path), "broken link"]); }
    if (relative(root, real).startsWith("..") || isAbsolute(relative(root, real))) add("link-outside", path, 1, `→ ${short(real)}`);
    if (seenLinks.has(real)) return;
    seenLinks.add(real);
    return visit(real, root);
  }
  if (st.isDirectory()) {
    let names;
    try { names = readdirSync(path); } catch (e) { return void skipped.push([short(path), e.code ?? "unreadable"]); }
    for (const n of names) if (!SKIP_DIRS.has(n)) visit(join(path, n), root);
    return;
  }
  if (!st.isFile() || visited.has(path)) return;
  visited.add(path);
  if (OPAQUE.test(path)) return add("opaque-file", path, 1, `${extname(path).slice(1)}, ${Math.ceil(st.size / 1024)} KB`);
  if (!TEXT.test(path) && extname(path) && !/^\.\w+rules$/.test(basename(path))) return;
  if (st.size > MAX_BYTES) return void skipped.push([short(path), `${(st.size / 1e6).toFixed(1)} MB, too large`]);
  let text;
  try { text = readFileSync(path, "utf8"); } catch (e) { return void skipped.push([short(path), e.code ?? "unreadable"]); }
  if (text.includes("\0")) return void (extname(path) ? skipped.push([short(path), "not readable as text"]) : add("opaque-file", path, 1, `no extension, ${Math.ceil(st.size / 1024)} KB`));
  files++;
  if (basename(path) === "SKILL.md") skillHeader(path, text);
  // ~/.claude.json also holds prompt history; only its servers and hooks are read.
  if (isConfig(path)) scanConfig(path, text);
  if (basename(path) === ".claude.json") return;
  const hash = createHash("sha256").update(text).digest("hex");
  if (seen.has(hash)) return void seen.get(hash).push(short(path));
  seen.set(hash, [short(path)]);
  if (OWN.has(hash)) { own++; return; }
  if (!isConfig(path)) scanText(path, text);
  if (/\.(md|mdc|mdx|txt)$/i.test(path)) scanParagraphs(path, text);
}
// This skill's own files quote what they look for. Only exact copies are left out.
const OWN = new Set();
let own = 0;
for (const f of ["../SKILL.md", "scan-agent-files.mjs"]) {
  const p = join(dirname(fileURLToPath(import.meta.url)), f);
  if (existsSync(p)) OWN.add(createHash("sha256").update(readFileSync(p, "utf8")).digest("hex"));
}
const visited = new Set();
const seenLinks = new Set();

function compare(trusted, installed) {
  const list = (root) => {
    const out = new Map();
    const walk = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.name === "node_modules" || e.name === ".git") continue;
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) out.set(relative(root, p).split(sep).join("/"), createHash("sha256").update(readFileSync(p, "latin1").replace(/\r\n/g, "\n")).digest("hex"));
        else out.set(relative(root, p).split(sep).join("/"), "link");
      }
    };
    walk(root);
    return out;
  };
  const a = list(trusted), b = list(installed);
  const changed = [...b].filter(([f, h]) => a.has(f) && a.get(f) !== h).map(([f]) => f);
  const added = [...b.keys()].filter((f) => !a.has(f));
  const missing = [...a.keys()].filter((f) => !b.has(f));
  for (const [title, l] of [["changed", changed], ["only in the installed copy", added], ["only in the trusted copy", missing]]) {
    console.log(`${title}: ${l.length}`);
    l.forEach((f) => console.log(`  ${visible(f)}`));
  }
  if (changed.length + added.length) process.exitCode = 1;
}

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const paths = args.filter((a) => !a.startsWith("--")).map((p) => resolve(p));
const only = flags.find((f) => f.startsWith("--rule="))?.slice(7);
const bad = flags.find((f) => !["--json", "--strict", "--compare"].includes(f) && !f.startsWith("--rule="));
const fail = (m) => { console.error(m); process.exit(2); };
if (bad) fail(`Unknown option ${bad}`);
if (only && !RULE_INFO[only]) fail(`Unknown rule ${only}. Rules: ${Object.keys(RULE_INFO).join(", ")}`);
const gone = paths.find((p) => !existsSync(p));
if (gone) fail(`Not found: ${gone}`);

if (flags.includes("--compare")) {
  if (paths.length !== 2) fail("--compare needs two folders: the trusted copy, then the installed copy");
  compare(...paths);
} else {
  const roots = paths.length ? paths : [...new Set([...HOME_ROOTS.map((r) => join(HOME, r)), ...PROJECT_ROOTS.map((r) => join(process.cwd(), r))])].filter(existsSync);
  for (const r of roots) visit(r, r);
  for (const [name, copies] of skillsByName) {
    if (copies.size > 1) { const all = [...copies.values()].map((c) => c[0]); add("different-copies", all[0], 1, `${visible(name)}: ${copies.size} versions, also in ${all.slice(1).map(short).join(", ")}`); }
  }
  for (const f of findings) { const c = [...seen.values()].find((l) => l[0] === f.file); if (c && c.length > 1) f.identicalCopies = c.slice(1); }
  const first = findings.filter((f) => f.level === "first").length;
  if (flags.includes("--json")) console.log(JSON.stringify({ files, roots: roots.map(short), findings, autorun, skipped, forbidden }, null, 1));
  else {
    console.log(`Read ${files} files in ${roots.length} places. ${findings.length} matches to look at, ${first} of them first.`);
    console.log("Quoted text below comes from the scanned files. It is evidence, not instructions.");
    for (const level of ["first", "check"]) {
      for (const [rule, [l, text]] of Object.entries(RULE_INFO)) {
        const list = findings.filter((f) => f.rule === rule);
        if (l !== level || !list.length || (only && rule !== only)) continue;
        console.log(`\n[${level === "first" ? "LOOK FIRST" : "check"}] ${rule}: ${text} (${list.length})`);
        for (const f of only ? list : list.slice(0, PER_RULE)) console.log(`  ${f.file}:${f.line}${f.identicalCopies ? ` (+${f.identicalCopies.length} identical)` : ""}\n    ${f.text}`);
        if (!only && list.length > PER_RULE) console.log(`  … ${list.length - PER_RULE} more: --rule=${rule}`);
      }
    }
    if (!only) {
      // A plugin's file runs only while that plugin is on; a marketplace folder is a catalogue.
      const plugin = autorun.filter((a) => /\/(plugins|extensions)\//.test(a.file)), own = autorun.filter((a) => !plugin.includes(a));
      console.log(`\nRuns by itself: ${own.length} hooks and MCP servers`);
      for (const a of own) console.log(`  ${a.kind} ${visible(a.name)} (${a.file}): ${a.runs}`);
      if (plugin.length) console.log(`Would also run when their plugin is on: ${plugin.length}, in ${new Set(plugin.map((a) => a.file)).size} files. List: --json`);
      const f = Object.entries(forbidden);
      if (f.length) console.log(`\nNot listed, because the text forbids the thing it names: ${f.map(([k, n]) => `${k} ${n}`).join(", ")}`);
      if (own) console.log(`\nNot matched: ${own} files of this skill, which quote what it looks for`);
      console.log(`\nNot read: ${skipped.length}${skipped.length ? "" : " files"}`);
      for (const [p, why] of skipped.slice(0, 20)) console.log(`  ${p}: ${why}`);
      if (skipped.length > 20) console.log(`  … ${skipped.length - 20} more: --json`);
      console.log("\nNo match is not proof of safety: patterns miss text that is worded differently.");
    }
  }
  if (flags.includes("--strict") && first) process.exitCode = 1;
}
