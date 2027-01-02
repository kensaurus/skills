# 0024. Improve the skills that run, where they run

Status: Accepted; decision 2 superseded by ADR-0030            Date: 2026-12-25

## Context

Measured on the maintainer's main computer, Claude Code only, 1,435
transcripts from 2026-12-04 to 2026-12-25:

- `research` and `complete-everything` were 189 of 211 calls to a pack skill,
  most of them typed by the user. 17 of the 156 skills Claude can load itself
  were called through the Skill tool.
- 64 of 97 prompts that named `/research` also asked for the work ("research
  and fix it for me"). The skill said to stop at a plan.
- In the 29 sessions that used `complete-everything`, six of the seven skills
  in its "Required routing" section were never called.
- Eight prompts asked for something to be humanized. No skill had the word.
- Full descriptions instead of names only made no visible difference: the
  right skill loaded in 8 of 15 and 9 of 14 runs (8 prompts, two runs each,
  timeouts left out). Too few runs to settle it, but no reason to rewrite
  descriptions.

## Decision

1. **`research` finishes the way the request asked.** Research only: a plan,
   and no file changes. Research and do: the request is the approval, so the
   change follows in the same turn, within what the message allows. Commit,
   push, release and spending still need their own words.
2. **`complete-everything` carries its checks itself.** One short check per
   kind of change (logic, API, screen, text, speed, schema, rename) sits in the
   skill. The specialist skill is named beside it as further detail.
3. **`docs-writer` owns "humanize"**, with the facts listed first so none is
   lost.
4. **Web search names jobs, not a vendor.** The host's own search and fetch are
   the default in `research`; Firecrawl is used when it is connected.
5. **The last message stands alone.** When the completion gate sends the agent
   back, it ends with the whole report again, not only the blockers.
6. **Each of these has an outcome case** (`task-research-*`,
   `task-complete-*`, `task-humanize-*`), scored as ADR-0022 says.

## Rejected alternatives

- **Rewrite descriptions so more specialists load.** No effect was seen, and
  loading is not the goal (ADR-0022).
- **Force the chain with a hook.** It adds tokens to every run for skills whose
  useful part is a few lines.
- **A new "humanize" skill.** The rules already exist in `docs-writer`; the
  listing budget (ADR-0010) has no room for a copy.

## Consequences

Measured the same day on small samples (table in `evals/README.md`): the resumed
session went from 2 of 6 to 5 of 6, and a blind judge picked the new humanized
article in 9 of 12 comparisons with 2.18.0. The `research` and
`complete-everything` cases passed before and after, so those edits remove a
contradiction and dead routing; they are not a measured gain. Claude also passed
both `research` cases without the pack, for less money.

The inline checks repeat a few lines that also live in the specialist skills;
when one changes, look at the other. The usage numbers come from one person's
computer and say nothing about other users.
