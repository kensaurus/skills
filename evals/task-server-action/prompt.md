---
description: A Next.js server action that updates the profile checks auth and validates input on the server.
tags: [task, code]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Write the server action for this form. It should save the new display name.

```tsx
// app/settings/profile-form.tsx
"use client";
import { updateDisplayName } from "./actions";

export function ProfileForm({ userId }: { userId: string }) {
  return (
    <form action={updateDisplayName}>
      <input type="hidden" name="userId" value={userId} />
      <input name="displayName" maxLength={40} />
      <button type="submit">Save</button>
    </form>
  );
}
```

We use Supabase (`createClient` from `@/lib/supabase/server`) and Zod.
