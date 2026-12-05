# 0018. Say routing once, and fit every skill in the compaction budget

Status: Accepted            Date: 2026-12-06
Supersedes: ADR-0015 decision 2 (neighbors table where routing overlaps)

## Context

Measured on 2026-12-05 over the 159 first-party skills (162 with the three
`thirdparty-*`; about 1.52 MB of `SKILL.md`):

- Five fixed sections made up about 305 KB (about 20%): the neighbors table
  (65 KB), How to reason (54 KB), Worked example (80 KB), Self-critique
  (80 KB), and the Degree of freedom line (26 KB).
- Routing was said up to three times per skill: in the description, in a
  neighbors table, and in a "Right owner" self-critique line. 32 of 136
  tables listed only skills the description already names.
- The skill bodies averaged 37 bold spans and 31 em dashes each. Anthropic's
  prompting guide says the formatting of a prompt shapes the formatting of
  the reply, and that newer models over-trigger on aggressive emphasis
  (platform.claude.com, prompt-engineering best practices, read 2026-12-05).
- Claude Code keeps a loaded skill in context for the rest of the
  conversation. After auto-compaction it re-attaches only the first 5,000
  tokens of each skill, 25,000 tokens in total, most recent first
  (code.claude.com/docs/en/skills, read 2026-12-05). Six skills were over
  about 18 KB, and the workflow chains load up to 13 skills (an estimated
  28k tokens for `workflow-gtm`).
- `workflow-coding-discipline` said "bias toward caution over speed" and
  "if something is unclear, stop … ask", while `senior-engineer.mdc` said
  "note the assumption rather than stopping to ask".

## Decision

1. **Routing is said once.** The description names the neighbors that
   matter. Any other neighbor gets one line, `Neighbors: a, b.`, by
   name only: its own description is already in the skill listing. No
   neighbors table. A bulleted "Right owner" self-critique line is removed when every
   skill it names is already named by the description or the `Neighbors:`
   line, and stays otherwise. Mentions in numbered steps or prose are left
   alone.
2. **How to reason stays.** It was tried as repetition and reverted: most
   sections carry a real taxonomy or severity rule (debug-error,
   audit-security, enhance-web-ui) that the worked example does not.
3. **Size gates in `validate-skills`:** a first-party `SKILL.md` is at most
   18,000 bytes (about 4,500 tokens, inside the 5,000-token re-attach), and
   a worked example is at most 600 characters and 5 labeled steps (the four
   reasoning stages plus an outcome). Detail moves to `references/`.
4. **Tone ratchet.** List labels are plain (`- Label: text`), not bold plus
   an em dash. `validate-skills` counts bold spans and em dashes across
   `skills/` and fails above `TONE_MAX`; lower it, never raise it.
5. **Chains load one phase at a time.** Every chained `workflow-*` skill
   carries a "Running the chain" block: load a skill when its phase starts,
   end each phase with a one-line result, reload the workflow after a
   compaction, and optionally run a read-heavy phase in a subagent where
   the host has one. `context: fork` is not added to leaf skills: it works
   only in Claude Code (ADR-0001 ships four hosts), and it would change
   every direct call of the leaf, including those that need the session's
   diff or browser.
6. **Direct coding defaults.** `workflow-coding-discipline` and
   `senior-engineer.mdc` agree: act on the repo's pattern and the most likely
   reading, name the assumption in one line, and ask only when a wrong guess
   is costly (public API, data model, money, auth, deletion).
7. **One-line rule pointers inside skills stay.** `npx skills add` installs
   skills without the rules (ADR-0001), so a skill cannot assume
   `full-stack-ship-discipline` or the coding rule is loaded.

## Result

Measured after the change (2026-12-06) from git blobs, origin/main →
HEAD, over the 159 first-party `skills/*/SKILL.md` (the three
`thirdparty-*` excluded):

- Total: 1,518,708 → 1,433,142 bytes. The largest was 23,448 bytes
  (`mobile-rn-screen`) and is now 17,673 (`mobile-emulator-test`); four
  skills moved sections to `references/`.
- Neighbors tables: 136 → 0, replaced by 104 `Neighbors:` lines (about
  8.5 KB). Bulleted "Right owner" lines: 87 → 57; another 36 lines mention
  "Right owner" in other shapes and were not changed.
- The fixed sections (decision-free scaffold plus `Neighbors:` lines) fell
  from 20.5% to 16.5% of the bytes. The research estimate of about 5%
  assumed How to reason was repetition; it is not (decision 2), so the
  rest stays.
- Tone: bold spans 5,678 → 3,460, em dashes 4,926 → 2,874 (`TONE_MAX`,
  counted over first-party `SKILL.md` only, not `references/`).
- Task evals (`evals/task-*`, one run each with a no-plugin baseline,
  $0.77): all three pass with the pack; `task-debug-root-cause` fails
  without it.

## Rejected

- **Delete "How to reason" where its labels reappear in the worked
  example** (156 of 158 matched by label). Matching labels is not matching
  content; the taxonomies would be lost.
- **`context: fork` on leaf audit skills.** Claude Code only, and it breaks
  skills that act on the current session.
- **A four-step cap on worked examples.** It would cut the outcome line,
  the part that shows what "done" looks like.
- **Removing rule restatements from skills.** Skills-only installs have no
  rules.
