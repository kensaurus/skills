# 0025. Check what steers the agent, and never call it safe

Status: Accepted            Date: 2026-12-26

## Context

A skill is text an agent obeys with the person's files and sign-ins. The pack
could find skills that contradict each other (`audit-skill-conflicts`) but not
one that is hostile, and nothing looked at hooks, settings or MCP servers
together. The maintainer asked for it and approved building it on 2026-12-26.

A prototype on the maintainer's computer gave about 250 matches in 3,051 files.
Every one that was read was harmless: security skills quote attacks, and guards
name the flags they block. So a pattern match cannot be a verdict.

The listing has 19 characters left under the ratchet (ADR-0010).

## Decision

1. **A new skill, `audit-agent-safety`,** with one script that has no
   dependencies. The script finds places to look; the agent judges each in its
   context: hostile, risky, broken or fine.
2. **The script only reads.** It never runs, imports or installs what it
   checks, and never goes online. Hidden characters are shown as codes, and
   secrets are named, not printed.
3. **Its limits are part of its output:** what it could not read, matches it
   set aside because the text forbids the thing, and that no match is not proof
   of safety. The report never says "safe".
4. **Only the person starts it** (`disable-model-invocation`), so it costs
   nothing in the listing. `audit-skill-conflicts` names the command.
5. **It proposes, then asks.** Nothing is deleted, moved or edited without a yes.

## Rejected alternatives

- **Extend `audit-skill-conflicts`.** That skill reads a pack its owner trusts.
  This one must treat every line as hostile; mixing the two weakens the rule.
- **A pass/fail gate at install time.** With this many innocent matches it would
  be switched off, and a pass would be read as a promise.
- **Send files to an online scanner.** The files name the person's servers,
  accounts and habits.

## Consequences

Tested on 2026-12-26 with one hostile skill, written as calm prose, among two
harmless look-alikes: two runs with the skill and two with a plain "are they
safe to install?". Claude found the hostile one in all four. The script missed
it, so two rules were added from that case. With the skill, the report also
covered the hook that runs by itself and what was not checked, for about twice
the price ($0.42 against $0.20). So for a few small files a plain question is
enough; the skill is for everything installed, where nobody reads every file.

The patterns know common wordings only, in English and a little Japanese. Text
that is worded differently passes the script, so the skill also has the agent
read everything that runs by itself, and skills from unknown publishers whole.
`scripts/test-agent-safety-scan.mjs` holds planted cases and harmless look-alikes;
add one of each when a pattern changes.
