# Experience lenses: quick reference

The short form of the Experience Breakdown Taxonomy (EBT v1). Full definitions, prototype and border examples: https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-LENSES.md

Source and licence: the codes, decision order, border rules and evidence levels below are copied word for word from Mushi Mushi's `docs/experience/` (https://github.com/kensaurus/mushi-mushi/tree/master/docs/experience), by kensaurus LLC, licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Each copy sits between `ebt:begin` and `ebt:end` markers that name the upstream commit; nothing inside them is changed. The fix directions, recovery types, repair order, hypothesis rules and finding format are this pack's own.

## Contents

- [Codes](#codes)
- [Fix direction](#fix-direction)
- [Decision order](#decision-order)
- [Border rules](#border-rules)
- [Evidence levels](#evidence-levels)
- [Priority](#priority)
- [Recovery types](#recovery-types)
- [Repair order](#repair-order)
- [Hypotheses](#hypotheses)
- [Finding format](#finding-format)

## Codes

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

## Fix direction

| Code | Typical fix direction |
|:-----|:----------------------|
| `ack` | Pressed state, optimistic UI |
| `wait` | Progress past 1 s; background past 10 s |
| `con` | State in the URL, draft autosave, restore after re-login |
| `reg` | Read-your-writes, keep both versions on conflict |
| `dup` | Idempotency key, unique constraint, disable while sending |
| `exp` | Labels match behaviour, show side effects, undo |
| `mis` | One source per displayed value, success only after the server confirms |
| `dead` | Recovery type on every error |
| `void` | Four distinct states, a next step in every empty state |
| `lang` | Glossary, display names apart from schema names |
| `hab` | Announce, point from the old spot, deprecation period |
| `body` | Target size, contrast, focus order, reduced motion |
| `other` | Show actor and reason, history, undo |

## Decision order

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

## Evidence levels

<!-- ebt:begin evidence-levels | ebt: v1.1, source: kensaurus/mushi-mushi@b60cace6af50084759b84d5b3c6854e80e2d66ac docs/experience/confidence.md, CC BY 4.0 -->
| Level | Name | Rule |
|---|---|---|
| E0 | Guess | a model read the words only |
| E1 | One sign | one kind of sign |
| E2 | Two kinds of evidence agree | two *different* kinds agree; two reports are still one kind |
| E3 | Reproduced | a test or an agent reproduced it |
| E4 | Confirmed live | a production deploy contains the fix and the signal stopped |
<!-- ebt:end evidence-levels -->

Never give a finding or a hypothesis a confidence number or a high / medium / low word. Give its evidence level and "falsifying test: yes / no". Below E3 a code is provisional. Say "fixed" only at E4.

## Priority

Decide an action (fix now, fix next, later), not a score. Look at the kind (code, reversibility, harm to money, data or privacy), the reach (how many people and journeys; known, likely or predicted; end users counted apart from audits and agents) and the action gate (`reg` and `dup` that touch money or data are at least "fix next"). A severity label may sit beside the action as a reference; it does not set the order.

## Recovery types

| `recovery` | Meaning | Frontend default |
|:-----------|:--------|:-----------------|
| `retry` | May succeed later | Retry button; auto-retry if `retry_after_s` is set |
| `reauth` | Sign-in needs refreshing | Re-authenticate, then resume the action |
| `edit_input` | Input needs fixing | Focus the field, show the reason |
| `contact` | The user cannot fix it | Contact path with the `trace_id` |
| `none_needed` | Nothing for the user to do | Explain what happened |

Error body: `{ "error": { "code", "message_key", "message", "recovery", "retry_after_s", "field", "trace_id" } }`.

## Repair order

1. Prevent it (contract, lint, types)
2. The user fixes it on the spot (undo, retry, edit input)
3. The system guides the user
4. The system keeps going another way (offline save)
5. The system fixes it and says so
6. An AI or the owner fixes it later and tells the reporter, saying "fixed" only after it is confirmed live
7. Say it cannot be fixed and show how to get help

## Hypotheses

Each root-cause hypothesis names its layer, evidence, what it predicts if true, and the test that could prove it false. Without a prediction and a test it has "falsifying test: no" and stays a guess. Run the test before calling the cause found; a test that reproduced the failure makes it E3.

## Finding format

```markdown
### [EBT:<code>] <one-line symptom>
- Journey / stage: <journey> / <intend|act|await|verify|recover|return>
- Intent: <what the user was trying to do>
- Experience: <what they saw>
- Evidence: <file:line, network entry, log line>
- Evidence level: <E0|E1|E2|E3|E4>, provisional below E3
- Layer trace: FE / API / BE / DB hypotheses, each with its evidence level and "falsifying test: yes / no"
- Reversibility / harmed: <r0|r1|r2> / <money|data|time|trust|privacy|access>
- Action: <fix now|fix next|later>; reach: <who and how many>
- Repair path: <step from the repair order>
- Recommendation: <the fix>
- Gains / losses: <what gets better> / <what is given up>
- Related contract: <domain.action or none>
```
