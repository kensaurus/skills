---
name: research
description: >
  Research current practice in official docs and on the web before a
  non-trivial change: gap analysis and a file-mapped plan, then the change if
  you asked for it. Use when "look up current docs" or before anything
  unfamiliar.
license: MIT
effort: high
argument-hint: "[library, topic or question]"
---

# research — Production research protocol

**Degree of freedom: MIXED.** Repo-first inventory and official-docs
order `[LOW freedom — run exactly]`. Which sources to trust and which
pattern to recommend `[HIGH freedom]`.

Understand the current repo first. Then fetch version-matched official
docs. Then map findings back to specific files. Then finish the way the
request asked:

- Research only ("look up", "what is the best way", "show me a plan"): deliver
  the plan and stop. Change no files.
- Research and do ("research and fix", "proceed", "do it for me"): the request
  is the approval. Write the plan in a few lines, then make the change in the
  same turn (Step 9). Do not stop to ask whether to go ahead.

When the request is about how an app looks, reads, feels or responds, check in
the repo that the page exists, then load the one skill that fits before you
design. Research only what that skill leaves open: the docs rules below cover
that part, not the whole job. If several fit, take the one that names the
complaint.

- "What is this page?", confusing, not logical → `enhance-self-explaining-ui`
- Immersive, like a game, still looks like a web page → `enhance-immersive-ui`
- A design award, "judge it like a juror", still 8/10 → `enhance-web-redesign`
- Pricing, upgrade, paywall, credits or checkout looks wrong or like a scam →
  `enhance-web-conversion`
- Stuck, no feedback, no answer, "is it working?", "what if it fails" →
  `audit-ui-states`
- Another complaint about the look: pick by the skills' descriptions.

Recognizing a library, tool, or product name is not knowing its current state. Search the name as written and fetch the installed version's docs even when you think you already know the answer — that is the whole point of this skill.

Neighbors: `docs-adr`, `workflow-onboard`, `complete-everything`.

## How to reason

1. Observe: installed versions, current files, existing pattern
2. Interpret: what is actually missing vs what just looks old
3. Classify: keep / replace / add / reject (deprecated, CVE, untyped)
4. Decide: one recommended approach mapped to concrete files

## Worked example

> **Observe:** consumer asked whether the skills CLI overwrites slash
> commands; pack ships both `commands/*.md` and `skills/*/`.
> **Interpret:** two installers, two `--all` meanings; Cursor now
> slash-invokes skills so same-name pairs look duplicated.
> **Classify:** docs lie (skills add claimed to install commands); npm
> installer merge-overwrites correctly.
> **Decide:** keep npm installer as the full-pack path; add `--verify`;
> promote this protocol from command-only to a skill.

## Self-critique

Before delivering the plan, fail the run if any of these are true:

- Repo files were not read before the first external search
- Official docs for the *installed* version were skipped when available
- A recommendation has no source, or only one weak blog post
- The plan is not mapped to concrete repo paths
- A file was changed when only research was asked, or the reply stopped at a
  plan when the change was asked too

---

## Step 1: Understand the codebase context — before any external search

Before any external research, understand what you're working with.

### 1a. Discover Tech Stack

Read the dependency manifest to get exact library names and versions:

```
package.json          (Node/JS/TS)
requirements.txt      (Python)
pyproject.toml        (Python)
Cargo.toml            (Rust)
go.mod                (Go)
build.gradle          (Java/Kotlin)
Gemfile               (Ruby)
```

Extract: framework, major libraries, their exact versions.

### 1b. Read the Existing Implementation

Read the specific file(s) related to the topic being researched, in full — conventions, limitations, and TODOs live outside the obvious lines. Understand:

- What pattern is currently used?
- What dependencies does it rely on?
- What are the known limitations or TODOs?
- What conventions does the project follow?

### 1c. Formulate Research Questions

Write out explicitly:

```
Current state: [what the project does now]
Gap/goal: [what needs to improve or be added]
Specific questions:
  1. [question about best practice]
  2. [question about alternative approach]
  3. [question about edge cases]
```

---

## Step 2: Context7 — Official Documentation

Fetch current docs for the libraries involved. Use the Context7 MCP (if available).

### Resolve Library ID

```json
context7:resolve-library-id
{
  "libraryName": "<library-name>",
  "query": "<your specific question>"
}
```

### Fetch Documentation

Pick the best match from the resolution results, then:

```json
context7:query-docs
{
  "libraryId": "<selected-id>",
  "query": "<your specific question>"
}
```

Run Context7 for each major library involved. Prefer version-specific IDs when available.

If Context7 is not connected, skip to Step 3 and search the official documentation site directly.

---

## Step 3: Web search, when the docs do not answer

Search in three phases: a broad search for current sources (2 or 3 queries,
the current year in each), a full read of the 2 or 3 most authoritative pages,
then a search for real implementations of the same problem. Prefer official
docs, changelogs and maintainers' posts. The call shapes, query patterns and
search operators are in [references/web-search.md](references/web-search.md);
read it before the first web call.

---

## Step 4: Gap Analysis (the core of research-driven enhancement)

Compare what the project currently does against what research found. Produce a structured gap analysis:

```
## Gap Analysis: [Topic]

### What the project does correctly
- [pattern 1]: aligns with [source] recommendation
- [pattern 2]: follows current best practice

### What the project is missing
- [gap 1]: [source] recommends X, project does Y or nothing
- [gap 2]: [source] warns against current pattern, suggests Z

### Anti-patterns detected
- [anti-pattern 1]: project uses [old pattern], [source] recommends [new pattern] because [reason]

### New capabilities available
- [capability 1]: [library] now supports [feature] as of v[X], not yet adopted
- [capability 2]: [new approach] reduces complexity, project uses legacy pattern
```

---

## Step 5: Grounding contract  [LOW freedom — run exactly]

Every fact that reaches the plan carries its source. This is what keeps the
plan from drifting into confident filler.

- **Cite or abstain.** A claim gets a URL (or a repo `file:line`) and the date you
  read it. A claim with no source is written as `[unverified]` or dropped.
- **Date the query.** Search with the current year in the query and prefer pages
  dated this year or last. Record the publication date next to the source.
- **Pin the version.** Library facts name the version they apply to (`FlashList v2`,
  `Capacitor 8.3.2+`), never "the latest".
- **Quote the primary source once.** Vendor docs, changelogs, RFCs, and standards
  bodies outrank blog posts. When only a blog says it, say so.
- **Separate observation from inference.** "The docs say X" and "so the repo
  should do Y" are two sentences.
- **Numbers are measured, not remembered.** Any figure (chars, ms, %) comes from a
  command you ran or a page you read, and the plan names which.

The same contract applies to prose you ship: `docs-writer`'s
`references/plain-language-ste.md` has the writing side (plain language, no AI
tells) and a prose-lint recipe.

## Step 6: Synthesize and Decide

### Trust Hierarchy (when sources conflict)

1. Official documentation (highest trust)
2. Core maintainer posts / RFCs / changelogs
3. Engineering blogs from major companies (Vercel, AWS, Google, Meta)
4. GitHub discussions on official repos
5. Community articles with high engagement (current year, verified working)

### Conflict Resolution

When two authoritative sources recommend different approaches:

1. Check which source matches the project's installed version
2. Check which approach aligns with the project's existing patterns
3. Check which approach has fewer trade-offs for the project's scale
4. If still tied, prefer the simpler approach

### Validation Gates

| Gate | Check |
|------|-------|
| Fresh | Published current year or previous year, matches installed version |
| Secure | No known CVEs, follows OWASP guidelines |
| Typed | Full TypeScript support, no `any` escape hatches |
| Tested | Can be unit/integration tested, doesn't break existing tests |
| Compatible | Works with the project's other dependencies and patterns |

**Reject a pattern if:** it uses a deprecated API, has known vulnerabilities, skips error handling, requires a major refactor with unclear benefit, or conflicts with the project's architecture.

---

## Step 7: Plan Complex Implementations

Plan multi-file architectural migrations directly in the plan: ordered files, intermediate states, side effects. Thinking is native — the Sequential Thinking MCP is not shipped (ADR-0009) and adds nothing here.

Do **not** add Playwright MCP for research or browser checks — use headed `playwright-cli` per `protocol-browser-anti-stall`.

---

## Step 8: Apply to Codebase

Map every research finding to specific, actionable code changes.

```
## Implementation Plan

### Changes (ordered by priority)

1. **[file path]** — [what to change and why]
   - Before: [current pattern]
   - After: [recommended pattern]
   - Risk: [low/medium/high] — [explanation]

2. **[file path]** — [what to change and why]
   ...

### New dependencies (if any)
- [package@version] — [why needed]

### Breaking changes
- [description of what breaks and how to migrate]

### Edge cases to handle
- [edge case 1]
- [edge case 2]

### Verification
- [how to verify the change works]
```

---

## Step 9: Make the change, when the request asked for it

- Stay inside what the message allows. "Fix it" covers editing and running
  checks; commit, push, release and spending need their own words.
- Before you change something other code uses, find what depends on it: search
  for its callers, follow re-exports and new names, then find the tests that
  reach them. Run those tests before the edit and after. What was green and is
  now red belongs to this change. With no shell, read those callers and tests
  against the new behavior instead.
- If the request, done to the letter, breaks one of them, meet its goal another
  way and say so in one line.
- A few files: make the edits now and run the repo's own checks.
- Several parts, a deploy, or "complete everything": load `complete-everything`
  and give it this plan as the closure set.
- Close with what changed, the source each choice rests on, and every check
  that did not run, by name.

---

## Output Template

After research only, produce this summary. After research and do, keep it to
the approach, the changes made, gotchas and sources:

```markdown
## Research: [Topic]

### Recommended Approach
[Pattern name] — [one-line why this is best for this project]

### Implementation Plan
[Ordered list of file changes with before/after]

### Context
- Tech stack: [framework, libraries, versions]
- Current implementation: [brief description]
- Research goal: [what we're trying to learn/improve]

### Findings
[Key patterns and recommendations from research]

### Gap Analysis
- Missing: [what the project should add]
- Replace: [what the project should change]
- Keep: [what the project already does well]

### Gotchas
- [Edge case or risk 1]
- [Edge case or risk 2]

### Sources
- [URL] — [what it provided]
- [URL] — [what it provided]
```
