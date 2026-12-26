# Research call shapes

Context7 call bodies and web search topics for Step 1 of `SKILL.md`.

## Context7: library documentation

```json
context7:resolve-library-id
{
 "libraryName": "<DETECTED_LIBRARY>",
 "query": "caching deduplication error handling best practices"
}
```

```json
context7:query-docs
{
 "libraryId": "<RESOLVED_ID>",
 "query": "staleTime gcTime retry error handling optimistic updates"
}
```

Run for each major dependency (e.g., `@tanstack/react-query`, `axios`, `zod`).

## Web search: current API patterns

Use whatever search or fetch tool you have. If none works, go on from the code and the installed packages' own docs, and say so in one line.

Search: `<FRAMEWORK> API integration best practices [current year]`
