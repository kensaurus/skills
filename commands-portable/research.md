---
description: "Research current best practices in official docs and on the web, then plan the change, or make it if you asked for that"
argument-hint: "[topic or question]"
---

# Production Research Protocol

Topic / question: $ARGUMENTS

Asked for research only, stop at the plan. If the request also asks for the change, make it in the same turn. This prompt is the tool-agnostic copy of the `research` skill for hosts that cannot load skills.

---

## Steps

### 1 — Understand the codebase first

Before any external search:

- Read the dependency manifest (`package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`) for exact names and versions.
- Read the existing implementation related to the topic. Read the whole file, not a snippet.
- Write the current state, the gap, and the specific questions.

### 2 — Official docs for the pinned version

For every library involved:

1. If Context7 (or another docs MCP) is connected, query it for this version.
2. Otherwise open the canonical docs URL for the pinned version, not "latest" in general.
3. Note which version the page covers.

Recognizing a library or product name is not knowing its current state — search the name as written and read the pinned version's page, even when you know the tool well.

### 3 — Web research when docs are not enough

Use the host's web search and page fetch: a broad search, a full read of the two or three best official pages, then a search for a real implementation. Firecrawl, when it is connected and has credits, does the same job.

Angles: best practices, a production implementation, and common mistakes. Prefer `site:` on the official docs host.

### 4 — Gap analysis

- What this repo already does that matches the docs
- What is missing or contradicted
- What to keep, replace, or reject (deprecated API, CVE, untyped, conflicts with this repo)

### 5 — Decide

Trust, in order: official docs for the pinned version, the maintainer changelog, a vendor engineering post, the official repo's issues, then a dated community article with working code.

Reject a pattern that uses a deprecated API, has a known vulnerability, skips errors, or needs a large rewrite for an unclear gain.

### 6 — Plan, then finish as asked

For a non-trivial change, list the files, the before/after, the risks, and how to verify.

- Asked for research only: stop here and change no files.
- Asked for the change too: keep the plan to a few lines and make the change now. Commit, push, release and spending need their own words.

---

## Output

```
## Research: <topic>

### Context
- Pinned versions: ...
- Current implementation: ...

### Findings
...

### Recommended approach
...

### Gap analysis
- Keep / replace / missing: ...

### Implementation plan
1. path — change — risk

### Sources
- URL — what it provided
```

---

## Checklist

- [ ] Repo files were read before the first external search
- [ ] Docs match the pinned version
- [ ] At least one official source backs the recommendation
- [ ] The plan names concrete files
- [ ] Research only: no file was changed. Research and do: the change is made, and checks that did not run are named
