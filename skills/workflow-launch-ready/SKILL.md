---
name: workflow-launch-ready
description: >
  Launch-preparation sweep for a new app or major release. Use when "prepare
  for launch", "launch week", "everything before going live", "is the app
  launch-ready?", or "pre-launch sweep". Working tree to a PR →
  workflow-release-prep.
license: MIT
metadata:
  chain: "enhance-web-seo enhance-pwa audit-bundle-size audit-i18n workflow-quality-gate deploy-verify iterate-post-launch"
---

# workflow-launch-ready — Full Launch Preparation

**Degree of freedom: MIXED.** Skip/condition judgment `[HIGH freedom]`; sweep
order and quality-gate NO-GO block `[LOW freedom — run exactly]`.

The pre-launch sequence. Run once, get the complete picture across SEO, PWA,
performance, quality, and post-launch monitoring.

Local dirty-tree → merge-ready PR is **`workflow-release-prep`**, not this.

Copy this checklist and tick items as you go:

```
- [ ] Step 1: SEO: title, description, OG, canonical, JSON-LD, sitemap
- [ ] Step 2: PWA: manifest, service worker, offline; or note the skip
- [ ] Step 3: Bundle size: first-load JS 200 KB gzip or less
- [ ] Step 4: i18n: no hardcoded strings; skip if single locale, noted
- [ ] Step 5: Quality gate: a NO-GO verdict blocks launch
- [ ] Step 6: Deploy and smoke right after the production deploy
- [ ] Step 7: Day-1 iteration loop scheduled; launch checklist with verdict
```

## How to reason

1. Scope: new app / major release, not a dirty-tree PR. First read the README status and `docs/adr/`: if the project decided not to launch (showreel, paused, private), say so in the first sentence, say what a public launch would change, and judge readiness only for the use it chose
2. Sweep: which steps apply; which are honest skips
3. Verdict: LAUNCH-READY / WITH CONDITIONS / NOT READY
4. Handoff: day-1 loop scheduled; blockers named

## Worked example

> **Scope:** first public launch of a Next.js + Supabase app; single locale; PWA wanted.
> **Sweep:** SEO + PWA + bundle + quality-gate; skip i18n with a note.
> **Verdict:** NOT READY — quality-gate NO-GO on missing RLS on `profiles`.
> **Handoff:** fix RLS, re-run Gate 2, then `deploy-verify`; do not treat this as `workflow-release-prep`.

## Self-critique before reporting

- Not a PR-prep: local dirty tree was not routed here
- Skips named: PWA/i18n skipped only when inapplicable, in the table
- NO-GO blocks launch: quality-gate NO-GO is NOT READY, not "with conditions"
- Right owner: merge-ready PR → `workflow-release-prep`; npm package → `deploy-npm`

---

## Sweep sequence  [LOW freedom — run exactly]

```
1. SEO          → enhance-web-seo    (meta, OG, JSON-LD, sitemap, canonicals)
2. PWA          → enhance-pwa        (manifest, service worker, offline, install)
3. BUNDLE       → audit-bundle-size  (first-load JS ≤ 200 KB goal)
4. i18n         → audit-i18n         (if multi-locale: natural copy, no hardcoded strings)
5. QUALITY GATE → workflow-quality-gate (red-team + security + perf + unit tests)
6. DEPLOY       → deploy-verify      (post-deploy smoke after the release)
7. ITERATE      → iterate-post-launch (close loop on day-1 production signals)
```

Skip steps 2 (PWA) and 4 (i18n) if not applicable — note the skip in the checklist.

---

## A package, CLI or plugin instead of an app  [HIGH freedom]

Steps 1-4 and 6 do not apply; say so in one line. Judge it as you would, then
check for what a passing test suite hides:

- The published file, not the checkout: install it in an empty home folder, on the oldest runtime it claims, then upgrade from an older release and uninstall. What the user had before is still there.
- Older releases that can lose data or leak something, still installable with no warning.
- A check that is green but never looks, such as a scanner that only tests itself, and a default branch that merges on red.
- Each claim on the first screen against a measurement or the code, and against what the default install does.
- A major version: name what breaks for whom. With no breaking change, it is a minor.

Publishing is `deploy-npm`, which the user starts.

---

## Running the chain  [LOW freedom — run exactly]

- Load each chained skill when its phase starts, not before. A loaded skill stays in context for the rest of the conversation, and after a compaction only the most recent ones come back.
- End each phase with one short result in plain words: what it produced, the evidence, and the next phase.
- From the second phase on, keep `.cursor/workflow-launch-ready-state.md` current under six headings: Objective and approved scope; Decisions and why; Done, with the command and its result; Tried and failed, with the reason; Next action; Waiting for approval. Write facts, not your reasoning, and no secrets. Never commit the file. Delete it before the final report, also when you stop blocked; if a later session needs it, keep it and name it in the report.
- After a compaction, or in a new session, load this skill again, read that file, check it against `git status` and the diff, and resume at the first unfinished phase. Only the user's own words are an approval: quote them in the file when they give one, and ask again when the file has no quote.
- A phase that reads a lot (an audit, a crawl, a long log) may run in a subagent where the host has one. Brief it with the phase's inputs and take back only the findings. Phases that act on this session's diff, browser or working tree run inline.

## Step 1: SEO (read enhance-web-seo)  [HIGH freedom]

> Load the `enhance-web-seo` skill now and follow it.

Every public page needs: `<title>`, `meta description`, OG tags, canonical URL,
structured data (JSON-LD), and a sitemap entry.

---

## Step 2: PWA (read enhance-pwa)  [HIGH freedom]

> Load the `enhance-pwa` skill now and follow it.

Required: Web App Manifest + service worker with offline fallback, and no
installability errors in Chrome DevTools → Application → Manifest (Lighthouse 12
removed its PWA score).

---

## Step 3: Bundle size (read audit-bundle-size)  [HIGH freedom]

> Load the `audit-bundle-size` skill now and follow it.

Target: first-load JS ≤ 200 KB gzip. All routes lazy-loaded.

---

## Step 4: i18n (read audit-i18n — skip if single locale)  [HIGH freedom]

> Load the `audit-i18n` skill now and follow it.

Priority: no hardcoded user-facing strings, natural copy in all supported
locales, correct date/number/currency formatting.

---

## Step 5: Quality gate (read workflow-quality-gate)  [LOW freedom — hand off]

> Load the `workflow-quality-gate` skill now and follow it.

This step runs test-red-team, audit-security, audit-performance, and test-unit
internally. A NO-GO verdict from this step blocks launch.

Then check the privacy, terms, price and feature claims against the code and the
changelog. Say whether the main flow has ever worked against the real service.
If proving it costs money, list it as unproven; do not run it.

---

## Step 6: Deploy & smoke (read deploy-verify)  [LOW freedom — hand off]

> Load the `deploy-verify` skill now and follow it.

Run immediately after the production deploy. Confirm no new Sentry errors,
schema is healthy, and critical flows work.

---

## Step 7: Day-1 iteration loop (read iterate-post-launch)  [LOW freedom — hand off]

> Load the `iterate-post-launch` skill now and follow it.

Schedule this 24–48 hours after launch. Pull first real-user signals and
prioritize the first fix pass.

---

## Launch checklist output  [LOW freedom — run exactly]

Put this checklist first in the report. Copy only the gate's open findings into
it. Write "scheduled" only when a task or reminder exists.

```markdown
## Launch Readiness — [App] — [Date]

### Verdict: LAUNCH-READY / LAUNCH WITH CONDITIONS / NOT READY
[One sentence: yes or no, and why]

### Conditions (required for WITH CONDITIONS)
[list]

| Step | Status | Open items |
|------|--------|------------|
| SEO | ✅ / ⚠️ / ❌ | [list] |
| PWA | ✅ / ⚠️ / ❌ / skipped | [list] |
| Bundle size | ✅ / ⚠️ / ❌ | [X KB] |
| i18n | ✅ / ⚠️ / skipped | [list] |
| Quality gate | GO / NO-GO / CONDITIONAL | [see gate report] |
| Deploy smoke | ✅ / ❌ | [notes] |
| Day-1 plan | scheduled / not yet | [date] |

### Blockers (must fix before launch)
[list]

### Post-launch backlog (fix within 48 h)
[list]
```
