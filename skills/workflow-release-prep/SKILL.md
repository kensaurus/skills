---
name: workflow-release-prep
description: >
  Take the local working tree to a merge-ready PR against main: review, split
  if needed, commit, push, open the PR, drive CI green; never merge. Use when
  "prepare this for a PR" or "get my working tree merge-ready". Existing PR →
  workflow-pr.
license: MIT
metadata:
  chain: "audit-code-review workflow-git-commit workflow-pr"
effort: high
---

# Working tree to pull request

**Degree of freedom: HIGH.** Do the job the way you would without this skill. Then run
the checks below. Never merge. Push and open the pull request only if the request does not
rule it out and a remote is set up.

## Checks before the first commit

1. **Everything that is pending:** changed, staged, new and unpushed. Read each new file.
2. **What must not go in:** keys, `.env`, data of real people, database files, notes,
   `.orig` files, debug prints. Leave the file on disk, and say that git does not ignore
   it, if so.
3. **One subject or several?** One commit for each. Several pull requests only if the
   user wants that, or they cannot be reviewed together: say it, do not decide it.
4. **Does it agree with itself?** A changed number or rule also stands in the README, in
   tests, in texts users read. A red test may be right: say which side is wrong.
5. **Finished?** No new TODO, no skipped test, no empty handler.
6. **Who notices?** Name what users, prices or other programs will see differently.
7. **A branch, not main,** unless the repo works on main. All of it on one branch, and the
   user's tree stays as they need it.

Review the whole diff as `audit-code-review` does. A must-fix problem: stop and show it
before you commit around it. An open pull request with red checks: `workflow-pr`.

## The answer

Ready or not. The branch and its commits, one line each. What you left out and why. What
the user has to decide. The title and text for the pull request, if it is not open yet.
Leave out the checks above.

## Worked example

> Two commits on `fix-totals`. Not included: `customers.json`, which holds real addresses
> and is not in `.gitignore`. To decide: the new limit is 4,000, the help page says 5,000.

## Self-critique

- `git log --stat` shows only files the user would expect
- Every check of the repo ran after the last edit, or is named as not run
