/**
 * FILE: pack-scan.mjs
 * PURPOSE: What the pack's text asks an agent to run, read from the text itself.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Commands the project must have installed itself. npm has an unrelated package
 * under each of these names, and without a local install plain `npx <name>`
 * downloads it. `npx --no <name>` runs the project's own copy or stops.
 */
export const LOCAL_ONLY = new Set(["tsc", "cap", "email", "changeset"]);

export const walkFiles = (dir) =>
  readdirSync(dir).sort().flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walkFiles(p) : [p];
  });

export const readText = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

const SPEC = String.raw`@?[a-z0-9][\w./-]*(?:@[\w.^~*-]+)?`;
const CALL = new RegExp(String.raw`\b(?:npx|bunx|pnpm dlx|yarn dlx|npm exec)[ \t]+((?:-{1,2}[a-z-]+(?:=\S+)?[ \t]+)*)(${SPEC})`, "gi");
// An MCP server entry: "command": "npx", "args": ["-y", "<package>"]
const MCP_ENTRY = new RegExp(String.raw`"command":\s*"npx",\s*"args":\s*\[\s*(?:"-{1,2}[a-z-]+",\s*)*"(${SPEC})"`, "gi");

/** Every npm launcher call in a text: { line, name, version, local }. */
export function launchers(text) {
  const out = [];
  const add = (index, rawSpec, flags) => {
    const spec = rawSpec.replace(/[.,;:]+$/, "");
    const at = spec.lastIndexOf("@");
    out.push({
      line: text.slice(0, index).split("\n").length,
      name: at > 0 ? spec.slice(0, at) : spec,
      version: at > 0 ? spec.slice(at + 1) : "",
      local: /(^|\s)--no(-install)?(\s|$)/.test(flags),
    });
  };
  for (const m of text.matchAll(CALL)) if (!m[0].includes("\n")) add(m.index, m[2], m[1]);
  for (const m of text.matchAll(MCP_ENTRY)) add(m.index, m[1], "");
  return out;
}
