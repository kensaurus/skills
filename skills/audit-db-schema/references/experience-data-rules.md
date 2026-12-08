# Experience data rules

Schema defaults derived from what the user experiences. Each rule names the breakdown it prevents (codes from https://github.com/kensaurus/skills/blob/main/docs/EXPERIENCE-LENSES.md). Report a violation as a finding with the code, the table and column, and the fix.

## Contents

- [Rules](#rules)
- [Queries](#queries)
- [Reporting](#reporting)

## Rules

| # | Rule | Prevents | Pass when |
|:--|:-----|:---------|:----------|
| 1 | User-created records can be created idempotently | `dup` (a retry or double tap makes two rows) | The primary key is a client-generated UUID, or an idempotency key column carries a unique constraint |
| 2 | Anything a user can delete is soft-deleted by default | `dead` (no undo after a delete) | The table has `deleted_at timestamptz`, and reads filter on it (view, RLS or query) |
| 3 | Every mutable table records the actor | `other` (no one can tell who or what changed it) | `created_by`, `updated_by`, and `actor_type` limited to `human`, `ai`, `system` (check constraint or enum) |
| 4 | Each nullable column has a defined meaning for `NULL` | `void` (the screen cannot say why something is missing) | A column comment says whether `NULL` means unknown, not applicable, or not yet set |
| 5 | Money is an integer in minor currency units | `mis` and `lang` (rounding drift, wrong totals) | `bigint` or `integer` amount plus a currency code; no `float`, `real` or `double precision` for money |
| 6 | Timestamps carry a time zone | `lang` and `reg` (times shift between devices and regions) | `timestamptz`, never `timestamp without time zone` |
| 7 | User-visible state changes are an explicit state machine | `mis` (a status that contradicts reality) | A status enum or check constraint, with allowed transitions enforced in one place |
| 8 | A single source per aggregate the UI shows | `mis` (two screens show two numbers) | One view or function per metric; screens read from it |

## Queries

Postgres. Adapt the schema name.

```sql
-- 1. Tables without a unique idempotency column and with a server-generated id only
SELECT c.table_name
FROM information_schema.columns c
WHERE c.table_schema = 'public' AND c.column_name = 'id'
  AND c.column_default LIKE 'gen_random_uuid%'
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns k
    WHERE k.table_schema = 'public' AND k.table_name = c.table_name
      AND k.column_name IN ('idempotency_key', 'client_id', 'client_uuid'));

-- 2 and 3. Mutable tables missing soft delete or actor columns
SELECT t.table_name,
  EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = 'deleted_at') AS has_deleted_at,
  EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = 'created_by') AS has_created_by,
  EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = 'updated_by') AS has_updated_by,
  EXISTS (SELECT 1 FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.table_name = t.table_name AND c.column_name = 'actor_type') AS has_actor_type
FROM information_schema.tables t
WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE';

-- 4. Nullable columns with no comment explaining NULL
SELECT pc.relname AS table_name, a.attname AS column_name
FROM pg_catalog.pg_attribute a
JOIN pg_catalog.pg_class pc ON pc.oid = a.attrelid AND pc.relkind = 'r'
JOIN pg_catalog.pg_namespace pn ON pn.oid = pc.relnamespace AND pn.nspname = 'public'
WHERE a.attnum > 0 AND NOT a.attisdropped AND NOT a.attnotnull
  AND col_description(pc.oid, a.attnum) IS NULL;

-- 5. Money-like columns stored as floating point
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND data_type IN ('real', 'double precision', 'numeric')
  AND column_name ~* '(amount|price|cost|total|balance|fee)';

-- 6. Timestamps without a time zone
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND data_type = 'timestamp without time zone';
```

`numeric` in query 5 is a prompt to check, not a violation by itself: fixed-point `numeric` is exact, but a mix of `numeric` and integer minor units across tables still drifts in totals.

Lookup, log and join tables may legitimately skip rules 2 and 3. Say so per table instead of flagging it.

## Reporting

```markdown
### [EBT:dup] expenses has no idempotent create
- Evidence: `expenses.id` defaults to `gen_random_uuid()`; no idempotency column; client retries on timeout (`src/api/expenses.ts:31`)
- Fix: accept a client-generated UUID as `id`, or add `idempotency_key text UNIQUE`
- Reversibility / harmed: r1 / data, trust
```
