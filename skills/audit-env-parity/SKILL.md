---
name: audit-env-parity
description: >
  Read-only audit of config parity across dev, staging, and prod: missing or
  misnamed vars, drifted flags, hardcoded values, reused secrets. Use when
  "works locally but not in prod", "audit our environments", or "config
  drift".
license: MIT
effort: high
---

# audit-env-parity — Environments that agree

**Degree of freedom: MIXED** — Phases 0–1 `[HIGH freedom]`; Phase 2
three-way name diff `[LOW freedom — names only, never values]`.

Read-only. Find where environments disagree in ways that cause "works on my
machine", silent prod misbehavior, or leaked secrets.

**The classic outage:** a new env var added locally, referenced in code, never
set in prod — deploy is green, feature is broken.

> **Never print secret values.** Present the gap matrix; do not change host
> config until approved.

Neighbors: `workflow-environment-ready`, `plan-secrets-audit`, `plan-data-integrity`, `workflow-feature-flag`.

Do **not** fire for "did I commit a key" → `plan-secrets-audit`.
Do **not** fire for "prove this laptop can run the suite" →
`workflow-environment-ready`.

## How to reason

1. Observe: quote the `process.env` / `import.meta.env` read and whether the name exists in each env
2. Interpret: which runtime path breaks if that name is missing or public-prefixed?
3. Classify: referenced-but-unset / naming drift / secret reuse / hardcoded / dead
4. Severity: prod-missing or public-prefix secret = P0 / Critical. A name you
   could not look up is "unknown", goes under "Check by hand", and is never P0

## Worked example

> **Observe:** `process.env.STRIPE_WEBHOOK_SECRET` used in
> `app/api/stripe/route.ts`; name absent from Vercel prod; present locally.
> **Interpret:** deploy is green; webhook verify fails only in prod.
> **Classify:** referenced-but-unset (prod).
> **Severity:** P0.
> **Finding:** `STRIPE_WEBHOOK_SECRET` | prod absent | P0 | set the name;
> never print the value

---

## Phase 0 — Enumerate environments and sources  [HIGH freedom]

- Envs: local, preview/staging, prod
- Sources: `.env*`, `.env.example`, Vercel/Supabase/Fly dashboards, CI secrets,
  runtime config
- Demanded set: every `process.env.X` / `import.meta.env` / config object read

---

## Phase 1 — Parity and correctness  [HIGH freedom]

**Referenced-but-unset** — Code reads it; an env that runs that path lacks it.
P0 if prod-missing. Diff `.env.example` against real usage.

**Used by only some callers** — One client reads the override, another ignores
it, so one app talks to two backends. List every reader of each URL and key.

**Set-but-unreferenced** — Dead vars. Low severity; they hide real config.

**Naming drift** — `API_URL` vs `NEXT_PUBLIC_API_URL` vs `VITE_API_URL`.
Public prefixes shipping a *secret* → Critical; hand to `plan-secrets-audit`.

**Value drift that invalidates staging** — Flags, timeouts, model names that
make staging a different app than prod.

**Hardcoded-should-be-config** — URLs, regions, magic values in code. Prod
pointing at a dev resource (or reverse).

**Scripts that write to an environment** — Read every script in the manifest, `scripts/`
and CI that pushes config, schema, seeds or secrets. For each: which project it writes to,
who picks that project, what it would send from a developer's machine (localhost URLs, test
keys), and whether it asks first. A script that can overwrite production with local values
is a P0, even when a README warns against it.

**Behaviour drift** — Which branches and triggers can deploy to prod, dev-only
routes served in prod, and allowed origins and sign-in URLs against the ports the
app really uses.

**Secret reuse** — Same secret across dev/staging/prod (a dev leak is prod).
Prod secrets reachable from a dev context.

**Service targeting** — Staging DB/bucket/queue must not be prod
(`plan-data-integrity` if a test would hit real data).

---

## Phase 2 — Three-way gap  [LOW freedom — names only]

Diff names only (never values) between code-demands × local-has × prod-has.
A name present in all three with unknown value mismatch is still a manual
review flag.

---

## Definition of Done

- [ ] Envs + sources enumerated
- [ ] Code-referenced keys extracted
- [ ] Every referenced key checked in every env that runs it
- [ ] `.env.example` drift flagged
- [ ] Naming + public-prefix leaks identified
- [ ] Flag/value drift + hardcoded config found
- [ ] Cross-env secret reuse + staging→prod services checked
- [ ] Three-way gap produced with **no secret values**
- [ ] Nothing changed without approval

## Self-critique before reporting  [LOW freedom — do not skip]

1. No secret values: names and present/absent only
2. Evidenced: code read + env-has, not "probably set on Vercel"
3. Severity justified: P0 = prod-missing on a live path
4. Right owner: committed key → `plan-secrets-audit`; staging→prod data → `plan-data-integrity`
5. **Nothing changed** until approved

## Output format

1. The answer in three lines: which environments exist, and the worst gaps.
2. Findings, worst first: what breaks and where, the name, the fix. Kinds:
   missing, dead, misnamed, leaked prefix, hardcoded, drift.
3. Check by hand: names you could not look up, in one list.
4. Matrix, last: only names that differ between environments or are missing.
5. Fix order: prod-missing first, then leaks, then drift. Secrets →
   `plan-secrets-audit`.

## Related

- `workflow-environment-ready` — local preflight
- `plan-secrets-audit` — exposure / rotation
- `plan-data-integrity` — staging hitting prod
- `plan-backup-dr` — reconstructability of config after loss
- `workflow-feature-flag` — rollout, not parity
