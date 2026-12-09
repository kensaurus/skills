# Experience lenses (EBT v1)

A shared vocabulary for how a user's experience breaks, so audit, design, debug and plan skills report the same problem the same way. Each finding gets one code from the Experience Breakdown Taxonomy (EBT), a repair path, and evidence.

The template for designing an action so it does not break is in [EXPERIENCE-CONTRACT.md](EXPERIENCE-CONTRACT.md). The skill that writes one is `design-experience-contract`.

**Source and licence.** The canonical definitions live in Mushi Mushi's [`docs/experience/`](https://github.com/kensaurus/mushi-mushi/tree/master/docs/experience) (by kensaurus LLC, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Four blocks on this page are copied from there word for word: the codes, the decision order and the border rules (`breakdowns.md`) and the evidence levels (`confidence.md`). Each sits between `<!-- ebt:begin … -->` and `<!-- ebt:end … -->` markers that name the upstream commit. Nothing inside the markers is changed; the rest of this page (definitions, examples, priority, repair defaults, finding format) is this pack's own wording built on them. `node scripts/check-experience-sync.mjs` fails CI when a copy drifts from [experience-canonical.lock.json](experience-canonical.lock.json).

## Contents

1. [North Star and the seven promises](#north-star-and-the-seven-promises)
2. [Why](#why)
3. [The codes at a glance](#the-codes-at-a-glance)
4. [Definitions](#definitions)
5. [Decision order](#decision-order)
6. [Border rules](#border-rules)
7. [Prototype and border examples](#prototype-and-border-examples)
8. [Side axes](#side-axes)
9. [Evidence levels](#evidence-levels)
10. [Priority: an action, not a score](#priority-an-action-not-a-score)
11. [Mapping to report categories](#mapping-to-report-categories)
12. [Repair](#repair)
13. [Root-cause hypotheses](#root-cause-hypotheses)
14. [Finding format](#finding-format)
15. [Layer obligations quick reference](#layer-obligations-quick-reference)
16. [Which skills serve which promise](#which-skills-serve-which-promise)
17. [Changelog](#changelog)

## North Star and the seven promises

> Never take the user's flow away from their intent. When it happens, make it visible and recoverable.

| # | Promise | What it protects |
|:--|:--------|:-----------------|
| N1 | Intent first | Every screen, diagnosis and fix starts from what the user was trying to do. |
| N2 | Keep the time span | An answer within 100 ms, progress for anything past 1 s, and the user's context kept across waits, navigation and interruptions. |
| N3 | Tools disappear, seams show, control comes back | The tool stays out of the way. It shows the seams people judge by (syncing, offline, last checked, how much evidence the AI has). When it breaks, it says what happened and what to do next, and lets the user fix it themselves first. |
| N4 | Displays agree | Numbers, states and success messages agree with each other and with reality, in the user's words. |
| N5 | Respect body and habit | Easy to press, easy to read, and no breaking of what the user's hands already learned. |
| N6 | Others are visible and undoable | What AI, automation and other users did is visible and can be undone, and people keep their judgement as more is automated. |
| N7 | Join the report with the evidence | Tie what the user reported to what the system recorded (logs, code, network) before naming a cause. |

Each promise can be checked by a rule (lint, schema, types), an inspection (an audit step, a judge question), or a metric. A promise nothing can check is not a promise.

## Why

Error monitors see the system from the outside: exceptions, latency, status codes. Users meet the product from the inside: they intend something, act, wait, check the result, and recover when it goes wrong. Most reports that end up filed as "confusing" or "other" are a specific breakdown in that flow, and each breakdown has a known fix direction.

The codes follow the flow of intent (act, wait, verify, recover, return), the user's sense of time (just now, now, next), and how people use tools (the tool disappears in use and shows up when it breaks). The words in skills stay plain. The background (phenomenology of intent and time, tool analysis, conversation-analysis repair, abductive reasoning) lives only here.

## The codes at a glance

Six families, 13 breakdown codes, and `none`. Classify the family first, then the code. The plain label is what a person sees; the code is for prompts, tools and findings.

<!-- ebt:begin codes | ebt: v1.1, source: kensaurus/mushi-mushi@b60cace6af50084759b84d5b3c6854e80e2d66ac docs/experience/breakdowns.md, CC BY 4.0 -->
| Family | Code | Plain label (what the console shows) | One line |
|---|---|---|---|
| **T** Time | `ack` | Nothing happened | The person acted and got no sign it was received. |
| | `wait` | Kept waiting | A sign came, but the wait was long or showed no progress. |
| | `con` | Lost my place | Context before saving was lost: typing, scroll, filters, selection, session. |
| **R** Reality | `reg` | It went back | Something saved or sent later shows old, disappears, or differs between devices. |
| | `dup` | It happened twice | One intended action took effect more than once. |
| | `exp` | Not what I expected | There was a response, but the result, destination or side effect was not what the person expected. |
| | `mis` | Numbers don't agree | A number, status or success message contradicts another screen or reality, including "shown as done but actually failed" and false status words. |
| **F** Failure | `dead` | Stuck, no way forward | After a failure there is no next step at all. |
| | `void` | Empty, no idea why | An empty, zero or missing state whose meaning the person cannot tell. |
| **W** World | `lang` | Doesn't speak my language | Words, units, formats, structure or culture do not match the person's world: raw keys, internal ids, jargon, wrong language. |
| **B** Body | `hab` | Moved what I knew | A change broke something the person had learned to do. |
| | `body` | Hard to use | Hard to press, see, reach or read: size, contrast, clipping, overflow, keyboard or screen-reader access, layout shift. |
| **O** Others | `other` | Something acted behind my back | An AI, an automation or another person acted without visibility or a way to undo. |
| — | `none` | No experience impact | Type clean-ups, dependency bumps, test or verification reports. |
<!-- ebt:end codes -->

## Definitions

Each entry gives the test question, typical reports, signals, likely causes by layer, the repair pattern, and how to tell it from its neighbours.

### `ack` Nothing happened

- Test: right after acting, did the screen, sound or vibration show the action was received within about 100 ms?
- Reports: "the button does nothing", "I pressed it several times".
- Signals: three or more taps on one element within 1 s; a click with no DOM change and no request within 1 s.
- Causes: FE has no pressed state, no handler, an invisible overlay, or a blocked main thread. API answers only after slow synchronous work. BE queue backlog or cold start. DB lock wait.
- Repair: a pressed state, optimistic UI or spinner within 100 ms; separate the work from the feedback.
- Neighbours: a signal came but the wait was long → `wait`. Repeated taps ran twice → primary `dup`, secondary `ack`.

### `wait` Kept waiting

- Test: while waiting, could the user tell how long, and that it had not stalled?
- Reports: "it keeps spinning", "is it frozen?", "slow".
- Signals: action-to-result time (p50, p95); leaving or reloading while waiting.
- Causes: FE shows only an indeterminate spinner and no skeleton. API runs long work synchronously with no progress. BE N+1 queries or heavy synchronous jobs. DB missing index or full scan.
- Repair: progress or a skeleton past 1 s; past 10 s move the work to the background and notify on completion. Set a speed budget per action.
- Neighbours: no signal at all → `ack`. Input lost after the wait → `con`.

### `con` Lost my place

- Test: after an interruption, navigation, back or reload, did the user return to where they were? Saved data is intact; what was lost had not been committed yet.
- Reports: "my input was gone when I came back", "it jumps to the top", "filters reset", "I got logged out".
- Signals: a filled form remounting empty; scroll reset after A → B → A; leaving right after session expiry.
- Causes: FE keeps no state in the URL or storage, or a closing modal drops the draft. API session too short or token refresh fails. BE and DB have nowhere to keep drafts.
- Repair: state in the URL, draft autosave, and after re-login restore the screen and input.
- Neighbours: committed data came back old → `reg`. `con` is before commit, `reg` is after.

### `reg` It went back

- Test: did something the user saw as done get undone later?
- Reports: "I saved it and it went back", "I deleted it and it came back", "phone and laptop differ".
- Signals: a read right after a successful write returns the old value; sync conflicts; one record flipping between values.
- Causes: FE refetch overwrites an optimistic update with stale cache. API returns cached data after a write. BE eventual consistency, last-write-wins sync, out-of-order events. DB replica lag, isolation level, trigger side effects.
- Repair: read-your-writes for the writer, keep both versions on conflict and ask, show sync state.
- Neighbours: lost before commit → `con`. Same content appears twice → `dup`.

### `dup` It happened twice

- Test: is the number of results or effects larger than the user intended?
- Reports: "charged twice", "two identical entries", "many copies of the same notification".
- Signals: one form submitted twice within 2 s; identical records created close together.
- Causes: FE does not disable submit while sending, or retries are not idempotent. API has no idempotency key. BE double-processes retries or duplicate webhooks. DB has no unique constraint.
- Repair: client-generated idempotency key (UUID), unique constraint, disable while sending, merge duplicates when detected.
- Neighbours: duplicate caused by taps on an unresponsive button → primary `dup`, secondary `ack`.

### `exp` Not what I expected

- Test: put the expected result into words; where does the real result differ?
- Reports: "not what I expected", "it went to another screen", "I thought it would save, it sent".
- Signals: undo or back right after the action; a different action on the same screen right after.
- Causes: FE label and behaviour disagree, unusual placement or icon, destructive action without confirmation. API side effects not in the name (a GET that changes state). BE hidden side effects (auto-send, cascades). DB cascade delete or trigger.
- Repair: match the label to the behaviour, show side effects up front, preview, undo.
- Neighbours: wording caused it → primary `lang`, secondary `exp`. Too many results → `dup`. Different from before → `hab`. Check `exp` last; most breakdowns look like a surprise.

### `mis` Numbers don't agree

- Test: if the user trusted what the screen says and acted on it, would they decide wrongly?
- Reports: "the count differs by page", "it says healthy but there is a warning badge", "it said sent, nothing arrived".
- Sub-patterns: false success (an error was not checked); screens disagree (different ranges or definitions); stale display (external state changed); absence shown as good ("0 runs" shown as "all passed").
- Signals: cross-screen number checks fail; the same action is repeated right after a success message; server errors logged after a success message.
- Causes: FE shows success without checking the error, treats optimistic state as final, has several aggregation functions. API returns 200 with empty data on failure, defines ranges per endpoint. BE misses a poll or webhook, cache expiry. DB view and screen query disagree.
- Repair: one metric from one function or view; show success only after the server confirms; add a "last checked" time to external state; show "no data" as no data.
- Neighbours: the data itself is stale or gone → `reg` (`mis` is the display, `reg` is the data; a false success where nothing was saved is primary `mis`, secondary `reg`). Display correct, result surprising → `exp`.

### `dead` Stuck, no way forward

- Test: after the failure, could the user move toward their goal again?
- Reports: "an error and I can't continue", "same error whatever I do", "stuck".
- Signals: leaving within 30 s of an error; the same action failing repeatedly; a support contact after an error.
- Causes: FE shows a message with no action or no retry, or an error boundary blanks the page. API has no recovery type in errors, or everything is a 500. BE does not separate temporary from permanent failures. DB hard deletes, raw constraint errors.
- Repair: a recovery type on every error (see the common error shape in [EXPERIENCE-CONTRACT.md](EXPERIENCE-CONTRACT.md#common-error-shape)), undo, soft delete.
- Neighbours: stopped at an empty state rather than an error → `void`. An error the user can act on (retry, sign in, fix the input, a link elsewhere) is not `dead`; if its result surprised them it is `exp` (R5).

### `void` Empty, no idea why

- Test: could the user tell why something is missing and what to do next?
- Reports: "nothing shows up", "did my data disappear?", "where is it?".
- Signals: leaving from an empty state; leaving after zero search results; reloading an empty screen.
- Causes: FE renders not-loaded, empty, failed and forbidden the same way. API returns an empty list on failure, or does not separate `null` from empty. BE does not separate "filtered by permission" from "zero rows". DB leaves the meaning of `NULL` undefined.
- Repair: keep the four states (not loaded, empty, failed, forbidden) distinct from API to UI; put a next step in every empty state.
- Neighbours: something that existed is gone → `reg`.

### `lang` Doesn't speak my language

- Test: are the words, units and order the ones the user uses day to day?
- Reports: "what does this mean?", "I can't find it", "what is this number?".
- Signals: heavy tooltip use; back-and-forth between sibling pages; search terms that match nothing on screen.
- Causes: FE shows internal terms or error codes, menus mirror the data model, missing translations. API error messages written for developers. BE no domain glossary. DB schema names used as labels, time zone and currency handling.
- Repair: a glossary, display names separate from schema names, structure that follows the user's task, localisation.
- Neighbours: wording caused a wrong expectation → primary `lang`, secondary `exp`.

### `hab` Moved what I knew

- Test: did this friction exist before the change?
- Reports: "the old version was easier", "the button moved", "it broke after the update" (developers).
- Signals: a task takes longer right after a release; clicks on the old position; errors from a removed API.
- Causes: FE moved or renamed elements or shortcuts. API breaking change without a deprecation period. BE changed a default. DB migration changed a meaning.
- Repair: announce before, point from the old position, a migration period, semantic versioning, deprecation warnings.
- Neighbours: hard from the start → `body` or `lang`.

### `body` Hard to use

- Test: can the user do it with their body and setting (one hand, outdoors, small screen, assistive tech)?
- Reports: "hard to tap", "text too small", "the screen reader doesn't say", "can't reach it with one hand".
- Signals: mis-taps on small targets followed by undo; frequent zoom.
- Causes: mostly FE: target size, contrast, focus order, motion, unlabelled icons.
- Repair: accessibility standards, targets of 44 pt or more, respect reduced-motion settings.
- Neighbours: a broken layout as such stays a visual bug; tag `body` only when it costs the body effort.

### `other` Something acted behind my back

- Test: could the user tell who or what did what, and why, and undo it if needed?
- Reports: "it changed by itself", "who deleted this?", "I can't tell what the AI did", "someone else's edit overwrote mine".
- Signals: manual undo right after an automated action; collaborative edit conflicts.
- Causes: FE shows no actor or reason, no presence. API does not return the actor type. BE no log of automated actions. DB no `updated_by`, no actor type (human, ai, system), no history.
- Repair: show the actor, keep history, explain and allow undo of AI actions, show presence.
- Neighbours: the actor is visible and the result surprising → `exp`.

### `none` No experience impact

Internal problems with no user impact, or a user misunderstanding where the product behaved reasonably. Do not overuse it: "works as specified" can still be `exp` or `lang` if the user was surprised.

## Decision order

Ask in this order. The first match is primary, the second is secondary.

<!-- ebt:begin decision-order | ebt: v1.1, source: kensaurus/mushi-mushi@b60cace6af50084759b84d5b3c6854e80e2d66ac docs/experience/breakdowns.md, CC BY 4.0 -->
```
Q0  Did it affect anyone's experience at all?                       no  -> none
Q1  Was there any visible sign the action was received?            no  -> ack
Q2  A sign came, but the wait was long or showed no progress?      yes -> wait
Q3  Did a number, status or success message contradict another
    screen or reality?                                             yes -> mis
Q4  Was something lost?        before saving -> con ; after saving -> reg
Q5  Did one intended action take effect more than once?            yes -> dup
Q6  After a failure, was there no next step at all?                yes -> dead
Q7  Was an empty / zero / missing state impossible to interpret?   yes -> void
Q8  Did words, units, formats, structure or culture not fit?       yes -> lang
Q9  Did a change break a learned habit?                            yes -> hab
Q10 Was the cause physical difficulty (size, contrast, reach,
    overflow, access)?                                             yes -> body
Q11 Did an AI, automation or other person act unseen or
    without undo?                                                  yes -> other
Q12 Did the result, destination or side effect differ from
    what was expected?                                             yes -> exp
```
<!-- ebt:end decision-order -->

`mis` comes early because a false readout misleads the user before any data loss shows. `exp` comes last because almost every breakdown is a surprise in the broad sense; use it only when nothing more specific fits.

## Border rules

<!-- ebt:begin border-rules | ebt: v1.1, source: kensaurus/mushi-mushi@b60cace6af50084759b84d5b3c6854e80e2d66ac docs/experience/breakdowns.md, CC BY 4.0 -->
- **R1.** If a workaround exists (another action reaches the goal), it is not `dead`.
- **R2.** If a status word (running, not checked, can't send, all OK) is false, `mis` is primary,
  even if it also looks like waiting, emptiness or failure.
- **R3.** A feature missing in only one language or locale: primary `void`, secondary `lang`.
- **R4.** If layout stops the person going on (a hidden Next button), primary `dead`, secondary
  `body`. If it is only hard to press, `body`.
- **R5.** An error the person can act on (retry, sign in, fix the input, a link elsewhere) is not
  `dead`; if its result surprised them it is `exp`. `dead` is only "nothing on screen moves me
  forward". *Added 2026-12-08: `dead` vs `exp` was the pair raters split on most.*
- "Shown as saved but not actually saved": primary `mis`, secondary `reg`.
- Missing translation or raw i18n keys: `lang`. Clipped or overflowing text: `body`.
- Developer-facing problems (CLI, CI, SDK, console) are experiences too: classify them the same way.
<!-- ebt:end border-rules -->

One example per rule (this pack's own):

| Rule | Example |
|:-----|:--------|
| R1 | A deep link does not open the detail panel, but clicking the row does → `exp`, not `dead`. |
| R2 | A test run failed but still shows "running" → `mis`. |
| R3 | The menu and sign-in are missing only in one language's header → `void`, secondary `lang`. |
| R4 | The "Next" button sits under the bottom tab bar, so the lesson cannot be finished → `dead`, secondary `body`. |
| R5 | "Session expired. Sign in again" with a sign-in button → not `dead`; if signing in lost the draft, `con`. |

## Prototype and border examples

Three prototypes and two border cases per code. Use them as few-shot examples when classifying; measure agreement on cases that are not in this table.

| Code | Prototypes | Border cases |
|:-----|:-----------|:-------------|
| `ack` | A move or delete finishes with no confirmation and no undo. A purchase fails with no sound, vibration or message. Repeated taps on the same button within a second. | A signal came but the wait was long → `wait`. Repeated taps ran the action twice → primary `dup`, secondary `ack`. |
| `wait` | An account screen stays blank for five seconds. Live results lag two seconds behind. "Counting bookings..." for over a minute with no progress. | It never finishes and offers no next step → primary `wait`, secondary `dead`. Raw translation keys show while waiting → primary `lang`, secondary `wait`. |
| `con` | A bug report sent from the help page records the help page, not the screen with the problem. Onboarding asks the same question three times. Going back clears a half-filled form. | The link names one workspace but the last-used one opens → primary `exp`, secondary `con`. Saved data returns to an old value → `reg`. |
| `reg` | A deleted key stays in the list until reload. Saved highlights disappear at once. A vote looks saved, then is reverted. | Shown as saved but never saved → primary `mis`, secondary `reg`. Unsaved input is lost → `con`. |
| `dup` | "Load more" pressed twice lists the same items twice. A failed save creates a second payment-provider customer on the next try. A double charge. | Taps on an unresponsive button → primary `dup`, secondary `ack`. The same notification arrives many times for one record → `mis`. |
| `exp` | "Request changes" closes the pull request. A beginner level shows advanced material. A stated goal yields unrelated suggestions. | The label's wording caused it → primary `lang`, secondary `exp`. Behaviour changed since last week → `hab`. |
| `mis` | "51 failures" when there are 24. An "all healthy" banner beside a warning badge. "Sent" when sending was blocked. | The data itself is stale or gone → `reg`. The display is right and the result surprising → `exp`. |
| `dead` | Settings fail to save and the error shows only in a distant banner. The whole page crashes on a reference error. A conflict error that only says "refresh the page". | An empty state with no next step → `void`. A wait that never ends → `wait`. |
| `void` | Scheduled posts exist but the calendar is empty. Every cover shows "no image". A usage total shows no number. | "0" shown and the user decided wrongly on it → primary `mis`, secondary `void`. An error blocks progress → `dead`. |
| `lang` | A greeting illustration uses a gesture from another culture. A visitor abroad sees local time labelled with the server's time zone. A chart legend stays in English on a translated page. | Wording caused a wrong expectation → primary `lang`, secondary `exp`. Text too small to read → `body`. |
| `hab` | Help text keeps using a page's old name after a rename. A primary button moved and users click the old spot. An API was removed with no deprecation period. | Hard from the start → `body` or `lang`. A rename makes the meaning unclear → primary `lang`, secondary `hab`. |
| `body` | Low text contrast. A heading cut off at 390 px wide. A 24 px icon-only button. | A broken layout led to a misreading → `mis` or `lang`. Found by an automated screen audit → still `body`, reporter is an automated check. |
| `other` | After a merge, the deploy check and the reporter notice silently do not run. A backup key takes over with no reason shown. Generated tests run before anyone approved them. | The actor is visible and the result surprising → `exp`. An automation ran twice → `dup`. |
| `none` | A type-safety refactor. A dependency bump. A test report. | Works as specified but the user is stuck → `exp` or `lang`. A dependency vulnerability caused real harm → the matching code. |

## Side axes

All optional. Use them to group and rank findings.

| Axis | Values |
|:-----|:-------|
| Journey stage | `intend` (find and decide), `act`, `await`, `verify` (check the result), `recover`, `return` (come back later or on another device) |
| Reversibility | `r0` undo on the spot; `r1` reversible with effort (support, manual fix); `r2` irreversible (money, data loss, something sent outside, trust) |
| Harmed | `money`, `data`, `time`, `trust`, `privacy`, `access` (any number) |
| User stage | `novice`, `intermediate`, `expert` (only when it can be inferred) |
| Tech relation | `embodiment` (input, camera, editor: is it transparent and fast?), `hermeneutic` (dashboards, totals, maps: can it be read correctly?), `alterity` (AI assistants, automated fixes: can intent get across, can it explain and undo?), `background` (sync, notifications, backups: quiet normally, visible when wrong?) |

## Evidence levels

How much was actually seen, kept apart from how likely a cause is and from what to do ([ADR 0133](https://github.com/kensaurus/mushi-mushi/blob/master/docs/adr/0133-every-judgement-shows-likelihood-evidence-and-action-apart.md)). A sign is one of three kinds: words a person wrote (symbol), a screenshot or replay (icon), or a cause trace such as a failing log line, request or database row (index).

<!-- ebt:begin evidence-levels | ebt: v1.1, source: kensaurus/mushi-mushi@b60cace6af50084759b84d5b3c6854e80e2d66ac docs/experience/confidence.md, CC BY 4.0 -->
| Level | Name | Rule |
|---|---|---|
| E0 | Guess | a model read the words only |
| E1 | One sign | one kind of sign |
| E2 | Two kinds of evidence agree | two *different* kinds agree; two reports are still one kind |
| E3 | Reproduced | a test or an agent reproduced it |
| E4 | Confirmed live | a production deploy contains the fix and the signal stopped |
<!-- ebt:end evidence-levels -->

How the skills use them:

- **No numeric confidence.** A finding or hypothesis never carries a self-reported number or a high / medium / low word. It carries its evidence level and one more field: **falsifying test: yes / no**, whether a check that could prove it wrong is written down. A model's own certainty is not evidence.
- Two reports are still one kind of sign (E1). A contradiction between kinds (the screen says saved, the log says the write failed) lowers the level by one and is kept: it is how `mis` shows up.
- Below E3 a code is provisional. E3 needs a test or agent run that actually happened, not a model saying its test would support the cause.
- Say "fixed" only at E4: a production deploy contains the fix and the signal stopped. Merged or deployed is not E4.

## Priority: an action, not a score

Decide what to do next (fix now, fix next, later), not a number. Mushi Mushi's ADR 0133 rejects "a single composite score per bug or screen" because it hides what it combines, and asks every judgement to name its action. This pack weighs three things side by side and never multiplies them:

| Input | What to look at |
|:------|:----------------|
| Kind | The code, its reversibility (`r0`, `r1`, `r2`) and what it harms. Money, data and privacy weigh most. |
| Reach | How many people and which journeys hit it, and whether it is known (a person reported it), likely (only signals suggest it) or predicted (a check or a contract says it will happen). Count end users apart from the team's own audits, agents and automated checks. |
| Action gate | Rules that set a floor whatever the count: `reg` and `dup` that touch money or data are at least "fix next" (canonical, `confidence.md`: rare and costly beats frequent and cheap). A finding below E3 gets a reproduction before an irreversible fix. |

A severity label (critical, high, medium, low) may sit beside the action as a reference for trackers that need one. It does not decide the order. The numeric "severity hint" formula that EBT v1 once carried is not used here.

## Mapping to report categories

Most bug trackers (Mushi included) sort reports into broad categories. The codes split them into fix directions:

| Category | Usual codes |
|:---------|:------------|
| bug | `reg`, `dup`, `dead`, `ack`, `con` |
| slow | `wait`, `ack` |
| visual | `body`, `exp` |
| confusing | `lang`, `exp`, `void`, `hab`, `mis` |
| other | `other`, `none`, any |

## Repair

The code says what broke. Repair says who noticed, who fixed it, how, when, and what the user saw. The two are independent; record both.

| Axis | Values |
|:-----|:-------|
| Initiator (who noticed first) | `user`, `system`, `agent`, `owner`, `other_user` |
| Repairer (who fixed it) | same values |
| Path | `self_in_place` (retry, undo, edit input), `guided` (the system guides the user), `fallback` (an alternative path such as saving on the device), `auto` (the system fixes it), `agent_fix` (an AI fix PR), `owner_fix` (the owner fixes it by hand), `escalation` (contact support), `none` |
| Timing | `immediate` (within the same action), `same_session`, `later`, `never` |
| Visibility | `silent`, `acknowledged` (the fix is shown), `narrated` (the reporter is told what happened) |

Repair order. Prefer the highest step that works:

1. Prevent it (contract, lint, types).
2. The user fixes it on the spot (`self_in_place`: undo, retry, edit input).
3. The system notices and guides the user (`guided`).
4. The system keeps the experience going another way (`fallback`, such as saving offline).
5. The system fixes it and says so (`auto` + `acknowledged`).
6. An AI or the owner fixes it later and tells the reporter (`agent_fix` / `owner_fix` + `narrated`). Say "fixed" only after the fix is confirmed live; before that say "merged, checking it is live".
7. Say honestly that it cannot be fixed and show how to get help (`escalation`).

An AI fix is powerful but, from the user's side, it is the slowest repair. Let the user recover inside their own flow first.

Default repair path per code:

| Code | Default path | Example |
|:-----|:-------------|:--------|
| `ack` | 2 self_in_place | Pressed state at once; a retry button on failure. |
| `wait` | 4 fallback + 5 auto | Move it to the background and notify when done. |
| `con` | 5 auto | Restore the draft after re-login. |
| `reg` | 3 guided | "This was changed on another device. Which version do you want to keep?" |
| `dup` | 5 auto + acknowledged | Merge the duplicate and say so. |
| `exp` | 2 self_in_place | Ten seconds of undo. |
| `mis` | 6 owner_fix / agent_fix | One source per metric; show "last checked" until fixed. |
| `dead` | 3 guided | The next step from the error's recovery type. |
| `void` | 3 guided | "Nothing here yet. Add one here." |
| `lang` | 6 owner_fix | Fix the label through the glossary. |
| `hab` | 3 guided | "This moved to the top right." |
| `body` | 6 owner_fix | Larger target, more contrast. |
| `other` | 2 self_in_place | Undo the AI's change in one step. |

Metrics: self-repair rate (share fixed at steps 2 and 3 by the user), time to repair, reporter notice rate (share of step 6 repairs where the reporter was told), recurrence rate in the same journey.

## Root-cause hypotheses

A diagnosis that reads well is not proof. Every root-cause hypothesis states what it predicts and the test that could prove it wrong:

| Field | Meaning |
|:------|:--------|
| `layer` | fe, api, be, db or infra |
| `hypothesis` | The suspected cause, in plain words. |
| `evidence` | What points to it (console line, network entry, file:line). |
| `predicts` | What we would observe if the hypothesis is true. |
| `test` | The check that would show it false. |
| `falsifying_test` | `yes` when `test` is written down and could prove the hypothesis wrong; `no` otherwise. |
| `test_result` | The result once run; empty until then. |
| `evidence_level` | E0 to E4 from [Evidence levels](#evidence-levels). Never a confidence number. |

Example: hypothesis "the refetch after an optimistic update overwrites the new row"; predicts "the GET right after the save does not contain the new row"; test "record the GET /expenses response right after saving and check for the row". A hypothesis without `predicts` and `test` has `falsifying_test: no` and stays a guess, whatever it sounds like. A fix whose test has not run is not done: run the test first. A test that reproduced the failure raises the cause to E3.

For `reg`, `dup` and `wait`, trace at least one hypothesis below the FE layer.

## Finding format

Every skill that uses the codes reports a finding in this shape:

````markdown
### [EBT:reg] The list reverts to old content right after saving
- Journey / stage: daily-logging / verify
- Intent: record an expense and check the balance
- Experience: after saving, the new row appears for a moment, then disappears
- Evidence: `src/hooks/useExpenses.ts:42` refetches with `staleTime: 0` from a replica after the optimistic update
- Evidence level: E2 (the report's words and the network log agree), provisional
- Layer trace:
  - FE: the refetch overwrites the optimistic update (E2; falsifying test: yes, record the GET right after saving; not run)
  - API: the list endpoint reads from a replica (E1, the code path only; falsifying test: yes, read from the primary and compare; not run)
  - DB: replica lag 200 to 800 ms (E0; falsifying test: no, measure the lag first)
- Reversibility / harmed: r1 / trust
- Action: fix next (`reg` that touches data); reach: 3 end-user reports on daily-logging
- Repair path: 6 owner_fix, narrated to the reporter after it is live
- Recommendation: read the list from the primary right after a write, or keep the optimistic row until sync completes
- Gains / losses: trust restored / more read load on the primary
- Related contract: expense.create
````

## Layer obligations quick reference

What each layer owes so a code does not happen. The full template and data rules are in [EXPERIENCE-CONTRACT.md](EXPERIENCE-CONTRACT.md).

| Code | FE | API | BE | DB |
|:-----|:---|:----|:---|:---|
| `ack` | Pressed state within 100 ms, optimistic display | Accept long work at once (202) | Heavy work as async jobs | Short locks |
| `wait` | Progress or skeleton past 1 s, background past 10 s | A way to read progress (job status, streaming) | A speed budget per action | Indexes, query plans |
| `con` | State in the URL, draft autosave | Session extension, token-refresh failure handling | A draft save API | A place to keep drafts |
| `reg` | Cache invalidation, reconcile after optimistic updates | Return fresh data right after a write | Read-your-writes, conflict detection | Replica reads, isolation level |
| `dup` | Disable while sending | Accept an idempotency key | Dedupe retries and webhooks | Unique constraints |
| `mis` | Success only after the server confirms; metrics from one function; "last checked" on external state | Never return failure as 200; one definition per aggregate | Detect missed external updates | One aggregate view |
| `exp` | Labels match behaviour; side effects shown first | GET never changes state; side effects in the name | List hidden side effects | Explicit cascades and triggers |
| `dead` | A next step per error | The common error shape with `recovery` | Separate temporary from permanent failures | Soft delete; constraint errors mapped to meaningful errors |
| `void` | Four distinct states | Four distinct states in responses | Separate "filtered by permission" from zero rows | Defined meaning for `NULL` |
| `lang` | Display names separate from schema names; localisation | User-facing message keys | A domain glossary | Money as integers; timestamps with time zone |
| `hab` | Stable positions for key elements; announce changes | Versioning, deprecation periods | Announce default changes | Announce migrations that change meaning |
| `body` | Target size, contrast, focus order, reduced motion | | | |
| `other` | Show actor, reason and presence | Return the actor type | Audit log for automated actions | `created_by`, `updated_by`, `actor_type`, history |

## Which skills serve which promise

| Promise | Skills |
|:--------|:-------|
| N1 Intent first | `design-prd`, `design-experience-contract`, `audit-ux-journeys` |
| N2 Keep the time span | `audit-ui-states`, `audit-performance`, `plan-perf-audit`, `enhance-web-instant-nav` |
| N3 Seams and repair | `audit-ui-states`, `plan-error-handling`, `backend-error-handling`, `design-api`, `audit-resilience` |
| N4 Displays agree | `audit-db-schema`, `design-api`, `debug-fe-be-integration`, `data-visualization` |
| N5 Body and habit | `audit-accessibility`, `audit-responsive`, `audit-uiux-design-system`, `plan-uiux-unification` |
| N6 Others are visible | `audit-db-schema`, `enhance-agent-guardrails`, `audit-gate-logic`, the `completion-judge` subagent |
| N7 Report joined with evidence | `debug-error`, `debug-fe-be-integration`, `debug-sentry-monitor` |

The [ladder in REFERENCE.md](REFERENCE.md#how-one-request-lifts-the-repo) puts one experience check on each rung.

## Changelog

- v1.1 (2.14.0): the codes, decision order and border rules (now with R5) and the evidence levels E0 to E4 are copied word for word from Mushi Mushi's `docs/experience/` under CC BY 4.0, stamped with the upstream commit and checked by `scripts/check-experience-sync.mjs`. "v1.1" is this pack's label for EBT v1 with R5 and the evidence ladder; the stamped commit pins the exact text. Numeric and high / medium / low confidence are gone: findings carry an evidence level and "falsifying test: yes / no". The severity formula is replaced by an action decided from kind, reach and an action gate.
- EBT v1 (2.13.0): 13 codes plus `none` in six families, decision order Q0 to Q12, border rules R1 to R4, side axes, severity hint, repair taxonomy, and hypotheses with predictions and tests.
