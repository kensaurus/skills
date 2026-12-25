# Web search: call shapes and queries

Read this when Context7 and the installed version's docs do not answer the
question. It holds the three-phase web search of `research` Step 3.

## Contents

- [Tools](#tools)
- [Phase 1: Broad search](#phase-1-broad-search)
- [Phase 2: Deep read](#phase-2-deep-read)
- [Phase 3: Discovery](#phase-3-discovery)
- [When a page does not load](#when-a-page-does-not-load)

## Tools

Use the host's own web search and page fetch (`WebSearch` and `WebFetch` in
Claude Code). If a Firecrawl server is connected and has credits, its
`firecrawl_search`, `firecrawl_scrape` and `firecrawl_map` do the same jobs and
handle pages that need JavaScript. After one "insufficient credits" or
sign-in error, use the built-in tools for the rest of the run.

Send independent searches and fetches in one message, so they run together.

## Phase 1: Broad search

Two or three queries from different angles:

| Angle | Query pattern |
|-------|---------------|
| Best practice | `[tech] [topic] best practices [current year]` |
| Upgrade | `[tech] [topic] migration guide from [old version]` |
| Mistakes | `[tech] [topic] common mistakes` |
| Security | `[tech] [topic] security OWASP [current year]` |
| Performance | `[tech] [topic] performance production` |

Search operators narrow a query: `site:react.dev` for one site, `""` for an
exact phrase, `-` to leave a word out.

## Phase 2: Deep read

Pick the two or three most authoritative results (official docs, changelogs,
maintainers' posts) and fetch each page. Ask the fetch for the exact text you
need, such as the config option and its default, and ask for it verbatim: a
summary can drop the condition that matters. A long page comes in parts; read
on from the offset the tool gives.

A search result's snippet is not a source. Cite only a page you fetched.

## Phase 3: Discovery

Look for code that solved the same problem:

| Query | Finds |
|-------|-------|
| `site:github.com [tech] [topic] example` | Repos that do it |
| `[tech] [topic] "how we" production` | Experience reports |
| `[tech] [topic] issue [error text]` | Known bugs and their workarounds |

Read the file that does the work, not only the README.

## When a page does not load

- 429 or a timeout: wait and try once more, then use another official page.
- The page needs JavaScript: try the docs site's Markdown version (`.md` at
  the end of the URL, or `llms.txt`), then the source file in the docs repo.
- Behind a sign-in: say so and name what you could not read.
