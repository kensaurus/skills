# Experience lenses: quick reference

The short form of the Experience Breakdown Taxonomy (EBT v1). Full definitions, prototype and border examples: https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-LENSES.md

## Contents

- [Codes](#codes)
- [Decision order](#decision-order)
- [Border rules](#border-rules)
- [Recovery types](#recovery-types)
- [Repair order](#repair-order)
- [Hypotheses](#hypotheses)
- [Finding format](#finding-format)

## Codes

| Code | Breaks when | Typical fix direction |
|:-----|:------------|:----------------------|
| `ack` | No sign the action was received within about 100 ms | Pressed state, optimistic UI |
| `wait` | Received, but long or no visible progress | Progress past 1 s; background past 10 s |
| `con` | Input, scroll, filters or session lost before commit | State in the URL, draft autosave, restore after re-login |
| `reg` | Saved data is old, gone, or differs between screens or devices | Read-your-writes, keep both versions on conflict |
| `dup` | One intended action took effect twice | Idempotency key, unique constraint, disable while sending |
| `exp` | The result, destination or side effect was not what the user expected | Labels match behaviour, show side effects, undo |
| `mis` | A number, status or success message disagrees with another screen or reality | One source per metric, success only after server confirms |
| `dead` | No next step after a failure | Recovery type on every error |
| `void` | Empty, zero or missing state with no meaning or next step | Four distinct states, a next step in every empty state |
| `lang` | Words, units or structure do not fit the user's world | Glossary, display names apart from schema names |
| `hab` | A change broke a learned way of doing it | Announce, point from the old spot, deprecation period |
| `body` | Hard to press, read or reach | Target size, contrast, focus order, reduced motion |
| `other` | AI, automation or another user acted unseen or without undo | Show actor and reason, history, undo |
| `none` | No user impact | (none) |

## Decision order

First match is primary, second is secondary: Q0 no impact `none`; Q1 no acknowledgement `ack`; Q2 long or opaque wait `wait`; Q3 readout contradicts another screen or reality `mis`; Q4 lost before commit `con`, after commit `reg`; Q5 took effect twice `dup`; Q6 no next step after failure `dead`; Q7 absence not understood `void`; Q8 words do not fit `lang`; Q9 learned habit broken `hab`; Q10 physical difficulty `body`; Q11 unseen actor `other`; Q12 anything else unexpected `exp`.

## Border rules

- R1: a failure with a workaround is not `dead`; use `exp` or the matching code.
- R2: a status that differs from the facts is `mis`, even if it looks like a wait or an empty state.
- R3: a feature missing in one locale is primary `void`, secondary `lang`.
- R4: placement that blocks progress is primary `dead`, secondary `body`.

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

Each root-cause hypothesis names its layer, evidence, what it predicts if true, and the test that could prove it false. No prediction and test means low confidence. Run the test before calling the cause found.

## Finding format

```markdown
### [EBT:<code>] <one-line symptom>
- Journey / stage: <journey> / <intend|act|await|verify|recover|return>
- Intent: <what the user was trying to do>
- Experience: <what they saw>
- Evidence: <file:line, network entry, log line>
- Layer trace: FE / API / BE / DB hypotheses with confidence
- Reversibility / harmed: <r0|r1|r2> / <money|data|time|trust|privacy|access>
- Repair path: <step from the repair order>
- Recommendation: <the fix>
- Gains / losses: <what gets better> / <what is given up>
- Related contract: <domain.action or none>
```
