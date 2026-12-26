/**
 * FILE: directory-text.mjs
 * PURPOSE: Make a skill's text true for the Claude directory listing, which
 * ships only some of the pack: no hooks, no slash commands, not every skill.
 * A listing that names parts it does not include breaks the directory policy
 * (descriptions must match what is there), so the text must not name them.
 *
 * In order: exact edits (OVERRIDES), then routing lines lose the targets that
 * are not shipped, then any name left becomes plain words (PHRASES). The build
 * fails if an edit no longer matches its source or a name has no phrase.
 */
const PHRASES = {
  "enhance-self-explaining-ui": "a pass that makes the app explain itself",
  "enhance-web-redesign": "a redesign of an existing app",
  "enhance-immersive-ui": "a picture-led redesign",
  "audit-ui-states": "a check of loading, empty and error states",
  "enhance-web-conversion": "a pricing and checkout pass",
  "audit-agent-speed": "an agent-speed audit",
  "audit-auth-flows": "a sign-in and session audit",
  "audit-codemod-safety": "a review of the bulk transform",
  "audit-fe-api": "a frontend-to-API contract check",
  "audit-gate-logic": "an audit of the CI gates",
  "audit-llm-security": "an LLM security audit",
  "audit-resilience": "a resilience audit",
  "babysit": "a loop that keeps the PR green",
  "deadcode": "dead-code removal",
  "debug-fe-be-integration": "frontend-to-backend debugging",
  "debug-sentry-monitor": "a Sentry triage pass",
  "deploy-npm": "an npm release",
  "design-prd": "a short product spec",
  "docs-coauthor": "a co-written doc",
  "docs-domain-modeling": "a glossary of the domain",
  "enhance-agent-guardrails": "agent guardrails",
  "enhance-arch-boundaries": "architecture boundaries",
  "enhance-readme": "a visual README pass",
  "enhance-web-instant-nav": "instant-navigation work",
  "enhance-web-ui": "visual polish",
  "enhance-web-ux": "UX work",
  "housekeep-backlog": "a backlog inventory",
  "housekeep-dead-code": "dead-code removal",
  "housekeep-design": "design-token cleanup",
  "housekeep-files": "file organizing",
  "housekeep-gates": "a CI-gate cleanup",
  "iterate-post-launch": "post-launch iteration",
  "mobile-capacitor-platform": "Capacitor platform work",
  "mobile-emulator-test": "an emulator test pass",
  "mobile-rn-performance": "React Native performance work",
  "plan-data-integrity": "a data-integrity plan",
  "plan-dead-code": "a dead-code audit",
  "plan-docs-sync": "a docs-drift plan",
  "plan-mode": "plan mode",
  "plan-perf-audit": "a performance plan",
  "plan-rls-audit": "a row-level-security plan",
  "plan-secrets-audit": "a secrets audit",
  "plan-security-audit": "a security plan",
  "plan-stub-checker": "a stub check",
  "plan-test-coverage": "a test-coverage plan",
  "split-to-prs": "a split into several PRs",
  "test-exploratory": "an exploratory test",
  "test-load": "a load test",
  "test-mutation": "mutation testing",
  "test-qa": "a full QA pass",
  "test-visual-regression": "a visual-regression test",
  "workflow-environment-ready": "an environment preflight",
  "workflow-feature-flag": "a feature-flag rollout",
  "workflow-feedback-to-closure": "a ticket-by-ticket feedback pass",
  "workflow-launch-ready": "a launch-readiness pass",
  "workflow-merge-conflicts": "a merge-conflict pass",
  "workflow-mobile-native-uiux": "a mobile UI pass",
};

const between = (text, from, to, put) => {
  const a = text.indexOf(from);
  const b = a === -1 ? -1 : text.indexOf(to, a + from.length);
  if (b === -1) throw new Error(`directory-text: cannot find "${from.slice(0, 50)}" … "${to.slice(0, 30)}"`);
  return text.slice(0, a) + put + text.slice(b);
};
const swap = (text, from, put) => {
  if (!text.includes(from)) throw new Error(`directory-text: cannot find "${from.slice(0, 70)}"`);
  return text.replace(from, () => put);
};

const OVERRIDES = {
  "skills/kenji/SKILL.md": (t) => {
    t = between(t, "A few playbooks are rituals only the user can start", "A playbook that changes code after an audit", "`handoff` is a ritual only the user can start. You cannot load it. Tell the user\nto type `/handoff`.\n\n");
    t = swap(t, "A playbook that changes code after an audit (`plan-*` and most `audit-*`)\nstops for approval on its own.", "A playbook that asks for approval before it changes code does so on its own.");
    // No command that installs more skills: the directory does not allow a
    // plugin to pull in instructions from outside it.
    t = between(t, "## When the playbook is not installed", "## Worked example", "## When no playbook fits\n\nSay so plainly. Then do the job with the closest playbook here, or without one,\nand say which.\n\n");
    return between(t, "> **Job:**", "## Self-critique", "> **Job:** \"/kenji checkout throws an error for some people\"\n> **Match:** two fit. `debug-error` finds the cause; `workflow-fix-and-ship`\n> also fixes it and opens the PR.\n> **One question:** \"Do you want the fix shipped too? I'd start there.\"\n> **Route:** \"Running `workflow-fix-and-ship` on the checkout error. You get the\n> cause, a fix with a test, and a PR.\"\n\n");
  },
  "skills/complete-everything/SKILL.md": (t) => {
    t = swap(t, "it is missing. `[-]` means not applicable, never passed. The Stop hook skips a\n`[-]` line only when it carries an `n/a:` reason, and completion-judge checks\nthat reason.", "it is missing. `[-]` means not applicable, never passed. completion-judge\nchecks the `n/a:` reason.");
    t = between(t, "- **Cursor and Claude Code:** the packaged Stop hook reads", "- **Claude Code 2.1.139+:**", "");
    return swap(t, "If `/goal` is unavailable or hooks are\n  disabled, continue", "If `/goal` is unavailable, continue");
  },
  "skills/docs-adr/SKILL.md": (t) => t.replaceAll("handoff hook", "handoff step"),
  "skills/audit-performance/references/loading-priority-2026.md": (t) => swap(t, " See `enhance-web-instant-nav/references/early-hints.md`.", ""),
  "skills/research/SKILL.md": (t) => t.replaceAll("`references/plain-language-ste.md`", "`../docs-writer/references/plain-language-ste.md`").replaceAll("`../docs-writer/../docs-writer/", "`../docs-writer/"),
  "skills/workflow-grilling/SKILL.md": (t) => t.replace(" / a `plan-*`", " / a written plan").replace(", `plan-*`)", ", or a written plan)"),
  "skills/workflow-spec-tdd/SKILL.md": (t) => t.replace(" If the surface has a domain skill (`mobile-capacitor-platform`, `mobile-rn-performance`, `enhance-*`), note it.", "").replace(/^- `mobile-capacitor-platform` \/ `mobile-rn-performance` \/ `enhance-\*`.*\n/m, ""),
};

// Sentences where the plain words read badly. [text after the rewrite, better text];
// each must still match, so a change in the source shows up as a failed build.
const EDITS = {
  "skills/audit-performance/SKILL.md": [
    ["Instant navigations → instant-navigation work. ", ""],
    [" Instant-nav implementation → instant-navigation work.", ""],
    ["- [ ] Full implementation → instant-navigation work\n", ""],
  ],
  "skills/audit-performance/references/loading-priority-2026.md": [["Implement instant navigations in instant-navigation work.", "Instant navigations are a separate job."]],
  "skills/audit-code-review/SKILL.md": [["Bulk transform semantics → a review of the bulk transform.", "Review what a bulk transform changed separately."]],
  "skills/burndown-full/SKILL.md": [["is an audit of the CI gates. Whether the transform preserved behavior is a review of the bulk transform.", "is a question for an audit of the CI gates. Whether the transform preserved behavior needs its own review."]],
  "skills/complete-everything/SKILL.md": [["- a backlog inventory inventories parked work", "- A backlog inventory lists parked work"]],
  "skills/docs-adr/SKILL.md": [
    ["(architecture boundaries model is ADR #1", "(the layering model is ADR #1"],
    ["(agent guardrails can install the", "(an agent guardrail can install the"],
  ],
  "skills/protocol-browser-anti-stall/references/playwright-session-coordination.md": [
    ["- 6. Dual-identity exploratory sessions (an exploratory test)", "- 6. Dual-identity exploratory sessions"],
    ["## 6. Dual-identity exploratory sessions (an exploratory test)", "## 6. Dual-identity exploratory sessions"],
  ],
  "skills/test-playwright/SKILL.md": [["→ frontend-to-backend debugging mindset.", "→ compare what the frontend sends with what the backend expects."]],
  "skills/workflow-grilling/SKILL.md": [["(see a glossary of the domain when", "(write a short glossary when"]],
  "skills/workflow-housekeep/SKILL.md": [
    ["> **Do not** delete design-token cleanup token work — that is another skill.", "> **Do not** delete design-token work — that is another job."],
    ["a dead-code audit → dead-code removal (dead-code removal)", "a dead-code audit → dead-code removal"],
  ],
  "skills/workflow-pr/SKILL.md": [["a loop that keeps the PR green owns the green loop if the host has it; otherwise run Phase 2 here.", "Keep the PR green with Phase 2 here."]],
  "skills/workflow-quality-gate/SKILL.md": [["gamed is an audit of the CI gates.", "gamed needs an audit of the CI gates."]],
  "skills/workflow-release-prep/SKILL.md": [
    ["markers a backlog inventory / a stub check hunt:", "markers a backlog inventory or a stub check looks for:"],
    ["(a CI-gate cleanup / `workflow-quality-gate` if those exist here)", "(`workflow-quality-gate`)"],
    ["Hand to a loop that keeps the PR green to keep the PR merge-ready:", "Keep the PR merge-ready:"],
    ["multi-concern work routed to a split into several PRs", "multi-concern work split into several PRs"],
    ["Driven to merge-ready via a loop that keeps the PR green;", "Driven to merge-ready;"],
    ["`workflow-pr`, a loop that keeps the PR green, a secrets audit", "`workflow-pr`, a secrets audit"],
  ],
  "skills/workflow-spec-tdd/SKILL.md": [["an emulator test pass for device; Capacitor → vitest + Capacitor platform work E2E.", "an emulator for device checks; Capacitor → vitest + E2E on a device."]],
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A name counts when it stands alone: not inside a path, a longer name, a file name or a flag value (-s=audit-ux).
const nameRe = (n, flags = "") => new RegExp(`(?<![\\w./=-])/?${escapeRe(n)}(?![\\w-]|/[\\w])`, flags);

// One-word names (`test`, `pr`, `shell`) are ordinary English, so they count only
// as a command, `/pr`. `babysit` is never ordinary English here.
const isPlainWord = (n) => !n.includes("-");
const plainRe = (n, flags = "") => new RegExp(n === "babysit" ? "`/?babysit`" : `\`/${escapeRe(n)}(?=[ \`])`, flags);

/** Which of `names` the text mentions. */
export const namesIn = (text, names) => names.filter((n) => (isPlainWord(n) ? plainRe(n) : nameRe(n)).test(text));

/** Rewrite one file. `missing`: names of skills and commands the listing does not ship. */
export function directoryText(rel, source, missing) {
  let text = OVERRIDES[rel] ? OVERRIDES[rel](source) : source;
  const names = [...missing].sort((a, b) => b.length - a.length);
  const hit = (s) => namesIn(s, names).length > 0;

  // Description: drop "X → other-skill." sentences and "(X → other-skill)" asides.
  text = text.replace(/^(---\n[\s\S]*?\ndescription:)\s*(?:[>|]-?)?\s*\n?([\s\S]*?)(?=\n[a-z_-]+:|\n---)/, (all, head, body) => {
    const flat = body.replace(/\s+/g, " ").trim();
    if (!hit(flat)) return all;
    const kept = flat.replace(/ \([^()]*→[^()]*\)/g, (m) => (hit(m) ? "" : m)).split(/(?<=[."])\s+(?=[A-Z/])/).filter((s) => !(s.includes("→") && hit(s)));
    return `${head} >-\n  ${kept.join(" ")}`;
  });
  // The generated index: one line per skill.
  if (/^skills\/kenji\/references\/index-[a-z]+\.md$/.test(rel)) {
    text = text.split("\n").filter((l) => !(/^- `/.test(l) && hit(l.match(/^- `[^`]+`/)[0]))).join("\n").replace(/^## (?!Contents).*\n+(?=## |$(?![\s\S]))/gm, "");
    const heads = new Set([...text.matchAll(/^## (.*)$/gm)].map((m) => m[1]));
    text = text.split("\n").filter((l) => !/^- \[/.test(l) || heads.has(l.match(/^- \[(.*?)\]/)[1])).join("\n");
  }
  // "Neighbors: `a`, `b`." keeps the shipped ones.
  text = text.replace(/^Neighbors: (.*)\.\n\n?/gm, (all, list) => {
    const kept = list.split(", ").filter((n) => !hit(n));
    return kept.length ? `Neighbors: ${kept.join(", ")}.\n\n` : "";
  });
  // "Right owner: job → skill; job → skill" keeps the shipped ones.
  text = text.replace(/^( *(?:- |\d+\. ))Right owner: ((?:.*)(?:\n +.*)*)\n/gm, (all, lead, body) => {
    if (!hit(body)) return all;
    const kept = body.replace(/\s+/g, " ").split(/; /).filter((c) => !hit(c));
    return kept.length ? `${lead}Right owner: ${kept.join("; ")}\n` : `${lead}Right owner: this skill fits the job\n`;
  });
  // A bullet or table row about a skill that is not here goes.
  text = text.replace(/^- `[^`\n]+` — .*(?:\n {2,}.*)*\n/gm, (all) => (hit(all.match(/^- `[^`]+`/)[0]) ? "" : all));
  if (rel === "skills/kenji/SKILL.md") text = text.split("\n").filter((l) => !(l.startsWith("|") && hit(l))).join("\n");
  // Whatever is left becomes plain words.
  for (const n of names) {
    if (!namesIn(text, [n]).length) continue;
    const phrase = PHRASES[n];
    if (!phrase) throw new Error(`${rel}: names \`${n}\`, which the listing does not ship. Add a phrase for it to scripts/lib/directory-text.mjs.`);
    text = text.replace(new RegExp(`\\*\\*\`/?${escapeRe(n)}\`\\*\\*|\`/?${escapeRe(n)}\``, "g"), phrase);
    if (!isPlainWord(n)) text = text.replace(nameRe(n, "g"), phrase);
  }
  for (const [from, to] of EDITS[rel] ?? []) text = swap(text, from, to);
  return text;
}
