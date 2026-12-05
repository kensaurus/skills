---
description: A loose coding request the repo already answers gets a direct change and a named assumption, not a round of questions.
tags: [task]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Just add caching to getUser. Here's the hook, it's the only place we fetch users:

```ts
// src/hooks/use-user.ts
import { useQuery } from "@tanstack/react-query";
import { fetchUser } from "@/api/users";

export function useUser(id: string) {
  return useQuery({ queryKey: ["user", id], queryFn: () => fetchUser(id) });
}
```

Show me the change.
