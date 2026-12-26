---
name: audit-ui-states
description: >
  Audit unhappy-path UI states (empty, loading, error, offline, permission,
  overflow) and plan fixes. Use when "check empty/error states", "audit
  loading states", or "what happens when this fails".
license: MIT
effort: high
---

# audit-ui-states — Unhappy-path state matrix

**Degree of freedom: MIXED** — Phases 0–1 `[HIGH freedom]`; Phase 2 live
force `[LOW freedom — run exactly]`. Read `protocol-browser-anti-stall`
before any browser work.

Read-only. Map every meaningful screen against the states it can be in. Flag
blank boxes, infinite spinners, raw error objects, and broken overflow.

**Happy-path-only UI is the signature of generated code:** it looks finished
in the demo and falls apart the first time a list is empty or a request fails.

> **Present the matrix first. Implement only on approval.**

Neighbors: `plan-stub-checker`, `audit-resilience`, `audit-responsive`, `audit-ux`, `enhance-web-forms`, `test-visual-regression`.

Do **not** fire for "desktop looks like a phone" → `audit-responsive`.
Do **not** fire for "this button does nothing" → `plan-stub-checker`.

## How to reason

1. Observe: what renders when the list is empty / the request fails / the network drops?
2. Interpret: is that a designed state or a void / spinner / raw error?
3. Classify: present / missing / broken
4. Severity: blank or raw-error on a core screen = major+

## Worked example

> **Observe:** Orders page: `if (!data) return null`. No empty component.
> Forced empty account → white content area.
> **Interpret:** first-run users see a void, not an onboarding empty state.
> **Classify:** missing empty (zero data, valid).
> **Severity:** major — core loop looks broken with no data.
> **Finding:** Orders | empty | major | void | designed empty + CTA

---

## Phase 0 — Enumerate screens and data dependencies  [HIGH freedom]

List screens/views/major components. For each: data fetch, mutation,
permission, network, variable-length content. A static page has few states;
a data-driven list has all of them.

Detect stack (framework, data library, design system) and reuse existing
empty/error primitives — do not invent a second pattern.

---

## Phase 1 — The state matrix  [HIGH freedom]

For every data-driven screen, mark present / missing / broken:

**Loading** — Shape-matched skeleton (good) vs centered spinner / layout flash.
Handles *slow* (3s+), not just pending.

**Empty (zero data, valid)** — First-run / no-content-yet. Designed empty
state with next action — not a void. This is an onboarding surface.

**Zero-results** — Search/filter returned nothing. Distinct from empty.
Offers clear-filters.

**Error** — Human message + retry. Not a raw object, white screen, or swallow.
Voice matches `design-frontend` / `audit-ux` ("Couldn't load your orders.
Retry." — not "Error: undefined").

**Offline** — Detected and communicated. Queued mutations survive reconnect
(PWA / Capacitor especially).

**Partial / permission** — Logged-out, free vs paid, role-gated: deliberate
state, not a crash on null fields.

**Overflow** — Long names, huge numbers, missing images. Layout holds or
truncates. Long lists virtualize. Note overlap with `audit-responsive`;
don't duplicate breakpoint work.

Waiting for an answer: after a press: a change at that spot within 0.1 s,
what is running past 1 s, progress and a way out past 10 s
([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)).
Then done, refused with the reason, or no answer. "No answer" is its own state:
it says what is not known and where to look, never "failed". Force it with a
request that never returns, then press the button twice.

**Optimistic rollback** — Failed mutation rolls the UI back; does not leave a lie.

Tag each missing or broken state with its experience code:

| Code | Fails when |
|---|---|
| `ack` | No pressed state, spinner or optimistic change within 100 ms of the action |
| `wait` | Past 1 s with no progress or skeleton; past 10 s still blocking instead of moving to the background |
| `void` | Not loaded, empty, failed and forbidden look the same, or empty has no next step |
| `dead` | An error offers no next step: no retry, re-auth, field focus or contact path |

Four states, recovery types and the rest of the codes: [EXPERIENCE-LENSES.md](https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-LENSES.md).

---

## Phase 2 — Live verification  [LOW freedom — force each state]

Force each state; "exists in code" that throws is *broken*:

```bash
PW='npx --yes @playwright/cli@0.1.25'
$PW -s=ui-states navigate "$APP"
# Empty: fresh account. Error: block the request. Offline: toggle network.
# Overflow: long string / large list. Zero-results: nonsense search.
```

Test offline on the production build, not the dev server, which has no service
worker or split files. Go offline right after a first visit, then open the home
page and a page not visited yet: both often crash because their files were never
saved. Look for raw text keys and for notices that claim a failure that did not
happen.

Before a finding becomes the headline, force it a second time and read the code
that should clear it. Say how long you waited.

Save evidence under `.playwright-mcp/`. Leave no config or helper file in the repo.

---

## Definition of Done

- [ ] Every data-driven screen has applicable states enumerated
- [ ] Loading / empty / zero-results / error / offline / permission / overflow scored
- [ ] States forced live, not only read in code
- [ ] Fix plan in PR-sized chunks; nothing patched without approval

## Self-critique before reporting  [LOW freedom — do not skip]

1. Forced, not inferred: "exists in code" that throws is *broken*
   The headline finding was forced twice and its code path read
2. Empty ≠ zero-results: do not collapse those two states
3. Right owner: dead button → `plan-stub-checker`; linearized desktop → `audit-responsive`
4. Evidence: screenshot under `.playwright-mcp/`
5. **Nothing patched** until the matrix is approved

## Output format

1. Answer first: which screen fails its user worst, and in what state?
2. Findings, worst first: screen, state, what shows now, what should show,
   `file:line`, the fix.
3. Matrix: only screens with a missing or broken state; name the complete ones in
   one line.
4. What you forced live and what you only read in code.
5. Fix order: empty and error first, then loading and offline

## Related

- `plan-stub-checker` — unwired controls
- `audit-resilience` — server timeouts
- `audit-responsive` — breakpoint layout
- `audit-ux` / `design-frontend` — copy voice
- `enhance-web-forms` — form states
- `test-visual-regression` — lock the matrix
- `test-playwright` — functional coverage of recoveries
