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

Read-only until approved or asked to fix. Map every meaningful screen against the states it can be in. Flag
blank boxes, infinite spinners, raw error objects, and broken overflow.

**Happy-path-only UI is the signature of generated code:** it looks finished
in the demo and falls apart the first time a list is empty or a request fails.

> **Present the matrix first. Implement only on approval.** A request that
> already says "fix" is that approval: list the worst, then fix them.

Neighbors: `plan-stub-checker`, `audit-resilience`, `audit-responsive`, `audit-ux`, `enhance-web-forms`, `test-visual-regression`.

Do **not** fire for "desktop looks like a phone" → `audit-responsive`.
Do **not** fire for "this button does nothing" → `plan-stub-checker`.

## How to reason

1. Observe: what renders when the list is empty / the request fails / the network drops?
2. Interpret: is that a designed state or a void / spinner / raw error?
3. Classify: present / missing / broken
4. Severity: blank or raw-error on a core screen = major+; a screen that says
   saved, undone or failed when the data says otherwise = critical

## Worked example

> **Observe:** Orders page: `if (!data) return null`. No empty component.
> Forced empty account → white content area.
> **Interpret:** first-run users see a void, not an onboarding empty state.
> **Classify:** missing empty (zero data, valid).
> **Severity:** major — core loop looks broken with no data.
> **Finding:** Orders | empty | major | void | designed empty + CTA

---

## Phase 0 — Enumerate screens and data dependencies  [HIGH freedom]

First find where data loads. One shared loader that feeds every screen is
audited once, before the screens.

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

**Error** — Human message + retry, and after the retry the screen shows the new
data without clearing a form, a filter or the place the person was at. Not a raw object, white screen, or swallow. Follow what runs after a
write that worked (reload, redirect): if that step fails, the person is not
told the save failed, or a second press makes a duplicate.
Nothing the person typed or recorded is lost on a failure, a stop or an
automatic time limit. Read where each error text is shown: "offline" from a
general error handler is a false notice.
Voice matches `design-frontend` / `audit-ux` ("Couldn't load your orders.
Retry." — not "Error: undefined").

**Offline** — Detected and communicated. Queued mutations survive reconnect
(PWA / Capacitor especially). A queued write that is refused later names the
entry. "Pending" comes from that row, not from the connection. Coming back
online, the notice clears and the action works again without a reload.

**Sound and video** — `play` fires before any sound. Waiting and failing are
handled, and a failed player can be started again: a disabled play button is a
dead end. A recorder or microphone can end by itself: the screen says so, and
Stop still saves what was taken.

**Partial / permission** — Logged-out, free vs paid, role-gated: deliberate
state, not a crash on null fields.

**Overflow** — Long names, huge numbers, missing images. Layout holds or
truncates. Long lists virtualize. Note overlap with `audit-responsive`;
don't duplicate breakpoint work.

Waiting for an answer: after a press: a change at that spot within 0.1 s,
what is running past 1 s, progress and a way out past 10 s
([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)).
Then done, refused with the reason, stopped by the person, or no answer. "No
answer" is its own state: it says what is not known and where to look, never
"failed" and never "nothing changed". Stopped keeps what was typed, ready to
send again. Before you set a give-up time, find the limit this exact call has
on the server (not in the repo? say so): wait longer than that, and restart the clock on each piece
received. Force it with a request that never returns, press the button twice,
then change a field and press again: the stored row must match the screen.

**Optimistic rollback** — Failed mutation rolls the UI back; does not leave a lie.
Undo is a write too: fail it offline and right after the save.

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

Force each state; "exists in code" that throws is *broken*. A native app, or
no browser: follow each request in code (what ends it, what clears the
spinner, what happens to the input) and mark the finding "read, not forced".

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

- [ ] Every data-driven screen in the asked scope has applicable states enumerated
- [ ] Loading / empty / zero-results / error / offline / permission / overflow scored
- [ ] States forced live, or marked "read, not forced" with the reason
- [ ] Fix plan in PR-sized chunks; nothing patched without approval or a request to fix

## Self-critique before reporting  [LOW freedom — do not skip]

1. Forced, not inferred: "exists in code" that throws is *broken*
   The headline finding was forced twice and its code path read
2. Empty ≠ zero-results: do not collapse those two states
3. Right owner: dead button → `plan-stub-checker`; linearized desktop → `audit-responsive`
4. Evidence: screenshot under `.playwright-mcp/`, or the handler's `file:line`
   for a finding that was read, not forced
5. **Nothing patched** until the matrix is approved, unless the request said fix

## Output format

1. Answer first: which screen fails its user worst, and in what state?
2. Findings, worst first: screen, state, what shows now, what should show,
   `file:line`, the fix.
3. Matrix: only screens with a missing or broken state; name the complete ones in
   one line.
4. What you forced live and what you only read in code.
5. Fix order: a false "saved" and lost work, then dead ends on the main
   screen, then empty and error, then loading and offline

## Related

- `plan-stub-checker` — unwired controls
- `audit-resilience` — server timeouts
- `audit-responsive` — breakpoint layout
- `audit-ux` / `design-frontend` — copy voice
- `enhance-web-forms` — form states
- `test-visual-regression` — lock the matrix
- `test-playwright` — functional coverage of recoveries
