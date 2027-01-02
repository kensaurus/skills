---
name: test-unit
description: >
  Write unit and integration tests for a named module or change. Use when
  "write unit tests" or "add tests for this function". Coverage plan →
  plan-test-coverage. Mutation score → test-mutation. Browser check →
  test-playwright.
license: MIT
---

# Unit tests

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Use the test runner, file places, names and style the repo already
has. Write the tests; do not stop at a plan. Change no product code.

## Checks before you say the tests are good

1. **Would it notice?** For each rule in the code, break it in your head: `>` to `>=`,
   a line removed, the wrong variable, plus to minus. Name the test that goes red. None:
   write it.
2. **Both sides of each limit:** the last value that passes and the first that does not.
3. **Each way out.** Every early return and every error has a test that reaches it, and
   asserts what did not change.
4. **What it leaves behind:** the saved record, the log or history entry, the total that
   adds up over two calls. Not only the returned value.
5. **The other one stays.** With two users or two items, the second is untouched.
6. **Expected values by hand**, from the rule or an example. Never computed the way the
   code does it.
7. **The same every day:** fixed dates, no shared state, any order, any time zone.

Found a bug on the way: say so, and do not write a test that calls it right. Examples
for mocks, components and routes: [references/details.md](references/details.md).
Measuring all this with a tool: `test-mutation`.

## The answer

Which rules are covered now, in one or two sentences, the command and its result, and
what you left out on purpose. A bug you found goes first. Leave out the checks above and
the set-up. Delete what you made to try things.

## Worked example

> Shipping is free "from 5,000 yen". Tests: 4,999 pays, 5,000 does not. A test with
> 10,000 alone would stay green if someone wrote `>`.

## Self-critique

- Every new test ran, with the repo's own command
- No product code changed
