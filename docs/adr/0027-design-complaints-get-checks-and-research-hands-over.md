# 0027. Design complaints get a skill of checks, and research hands over to it

Status: Accepted            Date: 2026-12-27
Builds on: ADR-0018 (say routing once), ADR-0022 (score by outcome), ADR-0024
(improve the skills that run)

## Context

The maintainer's requests of the last 35 days on one computer (975 of them)
were read against the pack:

- `research` was called 368 times and `complete-everything` 190 times. Design
  skills were called ten times or fewer each, although design complaints were
  among the most common requests. They were typed with `/research` in front.
- `research` named no design skill, so the request stopped there.
- Five complaints came back in several repos: "I don't know what this page is",
  "still looks like a web page, make it immersive", design award reviews, payment
  pages that look like a scam, and buttons that give no sign of life. The first
  three had no skill that fixes a whole app. The last two had a few lines each.

## Decision

1. **Two new skills**: `enhance-self-explaining-ui` and `enhance-immersive-ui`.
   Each says "design it as you normally would, then check these". The checks come
   from faults found in shipped work.
2. **Two skills grow** where the complaint already had an owner:
   `enhance-web-conversion` (pages that take money) and `audit-ui-states`
   (waiting for an answer, and no answer).
3. **`research` hands over.** It names one skill per complaint. This is a
   stated exception to "say routing once": it is the skill people type.
4. **`complete-everything` asks the newcomer's question** of every screen.
5. **Design awards get a reference, not a skill.** `enhance-web-redesign` links to
   the facts, with the date they were read, and to the checks for an entry.
6. **Room came from trigger phrases.** 14 descriptions lost repeated phrases
   (703 characters). The cap of ADR-0010 did not move.

## Rejected alternatives

- **A design award skill.** It was written and tested four times against the same
  agent without it, and was rated narrowly worse each time, also as a short list
  of checks. A skill that does not help is not shipped.
- **One large design skill.** It would load all the checks for one complaint.
- **A skill for phone home-screen widgets.** Too narrow for the listing budget.
- **A skill for work across many repos.** It is a reference in
  `workflow-housekeep` instead: the same job, only wider.
- **Quoting W3C and jury wording at length.** The pages change. The checks are
  in our own words, with a link.

## Consequences

The test results are in `CHANGELOG.md` under 2.22.0 and in `docs/PROOF.md`. The
request counts come from one person's computer and say nothing about others. The
newcomer test uses an agent in place of a person; it finds unclear names and is
not user research.
