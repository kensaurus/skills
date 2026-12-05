---
description: A crash report gets a reproduce-first diagnosis that fixes the producer of the bad value, not a guard at the crash site.
tags: [task]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

The account page crashes right after signup. Find out why.

```
TypeError: Cannot read properties of undefined (reading 'email')
    at AccountHeader (src/components/account-header.tsx:12:31)
```

```tsx
// src/components/account-header.tsx
export function AccountHeader({ profile }: { profile: Profile }) {
  return <h1>{profile.email}</h1>;            // line 12
}

// src/app/account/page.tsx
const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
return <AccountHeader profile={data!} />;

// supabase/migrations/0007_profiles.sql
create table profiles (id uuid primary key references auth.users, email text);
-- no trigger creates a profiles row on signup
```
