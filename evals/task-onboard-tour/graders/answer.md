---
type: llm
---

PASS if the reply does all four: says it is a small shop app on Next.js with React Query; explains the repeated schema, repo, service and route files under src/modules; points out uncommitted or unused work (the cart count on the feature branch); and warns about at least one real defect a newcomer would hit (login passes the bcrypt arguments in the wrong order, or an unknown tax region crashes checkout, or data lives only in memory).
FAIL if any of the four is missing, or it states something about the repo that is not true.
