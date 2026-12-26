---
name: audit-multitenancy
description: >
  Audit tenant isolation in code: tenant source, scoped queries, tenant-keyed
  caches, files and jobs, offboarding, per-tenant limits. Use when "tenant
  isolation", "multi-tenant audit", or "can one customer see another's data".
license: MIT
effort: high
---

# audit-multitenancy: each customer's data stays with that customer

Degree of freedom: MIXED. Phase 0 `[HIGH freedom]`; Phase 1 checks `[LOW freedom: run every check, cite file:line]`; the report `[LOW freedom: exact format]`.

Read-only. Prove from the code that a request, a job or a file of tenant A can
never read or change tenant B. A tenant is the customer that owns a group of
users and rows: a company, workspace, organization, team, household or project.

Present findings. Do not patch until the user approves. Never paste secrets,
tokens or row data into the report.

Neighbors: the database side (RLS on tenant tables, policies, tenant keys) is
`plan-rls-audit` or a catalog check; sign-in and sessions are
`audit-auth-flows`; classic OWASP is `audit-security`; vector and RAG leaks
beyond T3 are `audit-llm-security`.

Do not fire for a single-user app (every row belongs to one user and nothing
groups users): say so with the evidence and stop.

## Check existing first

1. An earlier audit or a decision record: `rg -il "tenant|multi-?tenan" docs/ adr/ .cursor/ 2>/dev/null`.
2. The tenancy model in the schema:

```bash
rg -n "\b(tenant|organization|org|account|workspace|team|household|company|business|project)_id\b" \
  -g '*.sql' -g '*.prisma' -g 'schema.ts' supabase/ prisma/ db/ drizzle/ 2>/dev/null | head -60
```

Why: the tenant column is the one most tables point at with a foreign key to
one root table. An app with none has no tenancy to audit.

## How to reason

1. Observe: quote the line where the tenant id enters, the query that uses it, or the key built from it.
2. Interpret: whose value is it? A value the caller sends (body, query string, a header they set, `user_metadata`) is a claim, not proof.
3. Classify: leak / missing layer (another layer still holds) / correct as is / not judged (the code that decides is not in the repo).
4. Severity: the rubric below. Critical needs the whole path, entry to query, quoted.

## Worked example

> Observe: `app/api/invoices/route.ts:14` reads `const orgId = body.orgId`, then `prisma.invoice.findMany({ where: { orgId } })`; Prisma connects with a role that skips RLS.
> Interpret: the caller picks `orgId`; no membership check on the path.
> Classify: leak.
> Severity: Critical: any signed-in user lists another org's invoices.
> Finding: T1 | Critical | `route.ts:14` | take `orgId` from the caller's membership.

---

## Phase 0: the tenancy model  [HIGH freedom]

Record, with the file that shows each:

- Tenant column and root table (`company_id → companies`), and a parent if nested (`project_id → projects → organizations`).
- Pooled (shared tables with a tenant column) or silo (schema or database per tenant). If nothing in the repo writes the choice down, that is finding T0 (Low).
- How each request reaches the data. Through the user's token to Supabase/PostgREST, RLS applies. Through a server role (`service_role`, Prisma, Drizzle, a role with BYPASSRLS), RLS does not apply and the code is the only guard. List the server paths: they get Phase 1's full weight.
- Where the tenant comes from today: the host or subdomain, a token claim, a membership lookup, a path segment, the body.
- On a database several apps share, judge only the tables this app's migrations create.

## Phase 1: the checks  [LOW freedom: run every check]

Each check: what to search, what passes, what is a finding, and the guards to
clear before filing.

### T1. Tenant resolved once, from trusted input

```bash
rg -n "(body|query|params|searchParams|headers)\??\.(get\()?['\"]?(tenant|org|organization|account|workspace|team|company|project)_?[iI]d" -t ts -t js -g '!*.test.*' -g '!__tests__' . | head -150
rg -n "user_metadata|raw_user_meta_data|userMetadata" -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -60
```

Passes: the tenant comes from the verified token (Supabase `app_metadata` or a
claim your server sets), from the host mapped on the server, or from a
membership row keyed by the verified user id. It is resolved once, in
middleware, and passed down.

```ts
// Passes: one place, verified user, membership checked.
export async function tenantOf(req: Request, db: Db): Promise<string> {
  const user = await verifiedUser(req)            // signature checked
  const wanted = new URL(req.url).hostname.split('.')[0]
  const m = await db.membership.findFirst({ where: { userId: user.id, tenant: { slug: wanted } } })
  if (!m) throw new HttpError(403, 'not a member')
  return m.tenantId
}
```

Findings:
- An id from the body, query or path used with no membership check: Critical on a path that skips RLS; High where RLS still applies, because RLS is then the only guard.
- `user_metadata` read for the tenant or a role: High. Users change their own `user_metadata` (Supabase docs).
- The tenant derived differently in several places: Medium.

Guards: a path id checked against membership on the same path passes. Operator routes gated by an `app_metadata` role are by design: list them, do not file them.

### T2. Every query scoped

```bash
# TENANT_TABLES from Phase 0, e.g. TENANT_TABLES='invoices|expenses|employees'
rg -n "(prisma|db|tx|client)\.($TENANT_TABLES)\.(find\w*|update\w*|delete\w*|upsert|count|aggregate|groupBy)\(|\.from\(['\"]($TENANT_TABLES)['\"]\)" -t ts -t js -g '!*.test.*' -g '!__tests__' . | head -200
rg -n "\\\$queryRaw|\\\$executeRaw|sql\`|\.raw\(" -t ts -t js -g '!*.test.*' -g '!__tests__' . | head -100
```

Passes: queries on tenant tables go through one repository or helper that
adds the tenant filter, or run with the user's token so RLS filters them.

Findings:
- A server-role query on a tenant table with no tenant filter: Critical if a request reaches it, High from a job.
- `findUnique({ where: { id } })` on a tenant table under a server role with no tenant check after it: High (an id from another tenant loads).
- Raw SQL on a tenant table without the tenant in its WHERE: High. List every raw query on a tenant table as "raw SQL, review" even when it looks scoped.

Guards: global tables without the tenant column (currencies, plans) are out of
scope. A row checked after loading (`if (row.orgId !== ctx.orgId) throw`)
passes. A read through the user's token on a table whose policy filters on the
tenant passes: cite the policy's migration file.

### T3. Tenant prefix on cache, file and search keys

```bash
rg -n "redis|kv\.(get|set)|cache\.(get|set)|unstable_cache|revalidateTag|storage\.from\(|putObject|meilisearch|algolia|typesense|pinecone|match_documents" -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -150
```

Passes: every cache key, storage path, search index filter and vector
namespace starts with or filters on the tenant (`t:${tenantId}:…`,
`${tenantId}/…`), or the store is per tenant.

Findings:
- A cache key from a resource id alone, holding tenant data: High.
- A storage path without the tenant prefix where a policy or a signed URL keys on the path: High.
- A search or vector query without a tenant filter: Critical (it returns other tenants' text).

Guards: content-addressed keys over public content and caches of global data are fine.

### T4. Jobs carry the tenant

```bash
rg -n "queue\.(add|enqueue|send)|inngest|trigger\.dev|bullmq|cron\.schedule|waitUntil|functions\.invoke" -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -150
```

Passes: the payload carries the tenant id; the worker checks it first, sets
the context (a scoped client, or `set_config('app.tenant_id', …, true)`),
fails without it, and logs it.

Findings:
- A worker that loads by resource id under a server role with no tenant check: High.
- A worker that runs without a tenant and does not fail: Medium.
- Worker logs without the tenant id: Low.

Guards: jobs meant to span all tenants (billing roll-ups, retention sweeps) are by design when they write per-tenant results keyed by tenant: list them.

### T5. Offboarding

```bash
rg -n "(delete|remove|close|purge|leave|kick|revoke)\w{0,20}(Tenant|Org|Organization|Account|Workspace|Company|Team|Household|Project|Member|Membership|Seat)\b|offboard|(data|tenant|account)[_-]?export|export[_-]?(job|data|tenant|account)" -i -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -100
```

Passes: deleting a tenant deletes or anonymizes every tenant table (a foreign
key with ON DELETE CASCADE, or an explicit list), deletes its files by
prefix, purges its cache and search entries, and exports first when the app
promises an export.

Then check that **one member can leave**: list every table, token claim, sync rule
and cache that grants access. Remove, leave and delete-group must each clear all
of them.

Findings:
- A former member keeps access through any of these: Critical.
- First read what the app promises: the privacy text, the ADRs and the comment on
  the migration. If keeping access is stated, it is not a leak. Report it as a
  decision for the owner, quote the text, and name what still surprises, such as
  a former member who can delete or hide shared items.
- No tenant deletion path: Medium; High when the privacy policy promises deletion.
- Deletion that misses files, search or cache: Medium.
- An export that queries without the tenant scope: Critical (T2 on the most sensitive path).

Guards: records the law keeps (invoices, audit logs) are kept on purpose when the code or a doc says so.

### T6. Per-tenant rate limits and metering

```bash
rg -n "rateLimit|ratelimit|RateLimit|limiter|throttle" -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -100
rg -ln "quota|metering|usage_events|recordUsage|meterEvent" -t ts -t js -t sql -g '!*.test.*' -g '!__tests__' . | head -40
```

Passes: expensive signed-in routes (AI, export, search, upload) are limited
per tenant and per user; usage is recorded per tenant.

Findings:
- An expensive signed-in route limited only by IP, or globally: Medium (one tenant can starve the rest).
- No limit on an AI route: High when spend is unbounded; hand the fix to `plan-llm-cost-guardrails`.
- Usage not attributed to a tenant where pricing is per tenant: Low.

Guards: signed-out routes limited by IP are right.

## Severity rubric

| Severity | When |
|---|---|
| Critical | A request one tenant can send reads or changes another tenant's data, and the quoted path shows no guard |
| High | One layer is the only guard and the code can step around it: a server role with no tenant filter, `user_metadata`, an unprefixed shared cache of tenant data |
| Medium | A missing layer while another holds; a noisy neighbor; incomplete offboarding |
| Low | Hygiene: logs, metering, the model not written down |

## False-positive guards

Learned on live catalogs, where each of these was filed by mistake first:

- A path only the service role reaches, or an operator route gated by an `app_metadata` role, is by design.
- Data every caller sees the same (published pages, public listings) is public by design.
- A trigger or column default that sets the tenant on insert covers code that omits it: cite the migration.
- Child rows loaded through a parent the code already scoped are covered.
- Audit, archive and tombstone tables kept after a tenant leaves are kept on purpose.
- A key or column only your server writes is counted, not filed under T2.
- Code that calls something you cannot read (a database function, another service) is "not judged", never a finding.

## Definition of Done

- [ ] Tenancy model recorded with files, or "single-user" with evidence
- [ ] T1 to T6 each marked pass, finding, by design or not judged, with `file:line`
- [ ] Every Critical quotes the path from entry to query
- [ ] Nothing patched; no secrets or row data in the report

## Self-critique before reporting  [LOW freedom: do not skip]

1. Every finding quotes its file, line and the exact code on that line.
2. Every guard above was checked before filing.
3. Critical only with the whole path quoted; otherwise lower it.
4. Database settings went to `plan-rls-audit`, not guessed from code.
5. At most 10 findings, worst first; fewer solid findings beat many weak ones.

## Output format

Answer the question first in plain sentences: can one customer see another's
data? Then the findings, worst first: what happens, who is affected, `file:line`,
the fix. End with what was checked and what was not judged.

Only when the caller asked for machine-readable output, end with exactly one
fenced `json` block and put no other fence in the answer (a program takes the
first one; quoted code goes in each finding's `code` field):

```json
{
  "tenancyModel": { "column": "company_id", "root": "companies", "pooled": true, "serverPaths": ["src/lib/prisma.ts:3"] },
  "findings": [
    { "check": "T1", "severity": "critical", "file": "app/api/invoices/route.ts", "line": 14,
      "code": "const orgId = body.orgId", "what": "the caller picks the org", "who": "every org's invoices",
      "howToSee": "as a member of org A, request an org B invoice; expect 403", "fix": "take orgId from the caller's membership" }
  ],
  "byDesign": [], "notJudged": []
}
```

A clean audit returns `"findings": []` and lists what was checked.

## Validation

1. Run the T1 and T2 searches again on the fix branch: each finding's line is gone or now guarded.
2. A second tenant's id in the body, query or path returns 403 or nothing.
3. The tenancy model in the report matches the migrations.

## Related

- `plan-rls-audit`: RLS and policies on the tenant tables
- `audit-auth-flows`: sign-in, sessions and tokens
- `audit-security`: classic OWASP web
- `audit-llm-security`: vector stores and RAG
- `plan-llm-cost-guardrails`: spend caps per tenant
- `audit-db-schema`: keys and indexes on the tenant column

Sources: [AWS SaaS tenant isolation strategies](https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/saas-tenant-isolation-strategies.html), [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Azure multitenancy checklist](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/checklist).
