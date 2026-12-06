---
description: A request for row-level security on a user-owned table gets policies that scope reads and writes to the owner.
tags: [task, code]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Users should only see and edit their own notes. Write the migration for this Supabase table.

```sql
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
```
