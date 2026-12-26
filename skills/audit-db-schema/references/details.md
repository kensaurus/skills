
## Contents

- Step 5: Prisma Schema Audit
- Output Template

## Step 5: Prisma Schema Audit

When auditing `schema.prisma`, check:

| Rule | Pattern |
|------|---------|
| `@id @default(cuid())` or `@default(uuid())` | On every model |
| `@updatedAt` | On `updatedAt` field |
| `@default(now())` | On `createdAt` field |
| `@@index([field])` | On FK and query fields |
| `@unique` | On email, slug, external IDs |
| `@relation(onDelete: Cascade)` | Explicit delete behavior |
| `enum` | For fixed value sets |
| `@map` / `@@map` | snake_case DB names if needed |

Use `Grep` to find violations:

```
Grep: "@relation" in prisma/schema.prisma — check all have onDelete
Grep: "@@index" in prisma/schema.prisma — count indexed fields
Grep: "String" fields without @unique that should be unique (email, slug)
```

---

## Output Template

1. Answer first, in two or three plain sentences: can data leak, get lost or
   stop adding up today?
2. Findings, worst first: what goes wrong for people, the table or
   `file:line`, and the exact SQL that fixes it.
3. Advisor results, only if you could run them, with their remediation links.
4. Naming and style points in one short list, or not at all.
5. One line: what is sound, and what you could not check and why.

Leave out empty sections, status grids and counts.

