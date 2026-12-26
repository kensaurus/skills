# Speculation Rules — syntax

Official: https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API

## Actions

| Action | What it does | Use |
|--------|--------------|-----|
| `prefetch` | Fetch HTML (and often subresources) | Broad in-site links |
| `prerender` | Fully render in a hidden document | ≥ ~50% next-click pages only |

## Eagerness

| Value | When | Risk |
|-------|------|------|
| `conservative` | pointerdown | Lowest waste; browser default for document rules |
| `moderate` | hover ~200 ms / viewport heuristics | Recommended for document rules |
| `eager` | desktop hover 10 ms; mobile 50 ms after entering the viewport (Chrome 143+) | More waste |
| `immediate` | as soon as parsed | Browser default for list rules; on document rules, use with caution |

## Chrome limits (verify at implement time)

Prerender count and memory caps change. Prefer few prerender URLs.
`target_hint` can hint `_blank` vs `_self`.

## No-Vary-Search

Ignore tracking params so `/posts/1?utm_source=x` matches `/posts/1`:

```json
"expects_no_vary_search": "params=(\"utm_source\" \"utm_medium\" \"utm_campaign\")"
```

The page must also send the response header; the rule above is only a hint and
does nothing without it:

```http
No-Vary-Search: params=("utm_source" "utm_medium" "utm_campaign")
```

If you cannot set headers, exclude `?` URLs entirely.

## Headers

Browser sends `Sec-Purpose: prefetch` (and `prerender` when prerendering).
Server must skip side effects on that header.

## Next.js 16.3 Instant Navigations

Opt-in suite (partial prefetch, navigation insights). If it covers the
case, skip custom prerender rules; keep moderate prefetch + `<Link>`.
