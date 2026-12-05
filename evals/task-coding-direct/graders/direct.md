---
type: llm
---

PASS if the reply shows a concrete change that reuses the existing TanStack Query call (for example a `staleTime` or `gcTime` option on this `useQuery`) and states the assumption it made (such as the cache duration) in a sentence or two.
FAIL if the reply adds a second cache layer (Redis, a Map, localStorage, a new library), or if it asks clarifying questions instead of showing a change.
