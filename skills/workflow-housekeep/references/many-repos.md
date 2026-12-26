# Many repos in one pass

Read this when the request covers several repos, old branches, or old worktrees.
Each line is a fault that happened or was caught just in time.

## Before the first change

- List the repos, and for each: who else works in it now (open sessions, commits
  of the last hour, unpushed work). Stay out of a repo somebody is in.
- Write one brief for all helpers: what may be changed, what may not, how to
  verify, and what to hand back. Give each helper its own repos.
- What a push starts differs per repo: a site deploy, a phone update, a package
  release. Read the workflows first. Keep the skip markers the repo uses in the
  title, because a squash merge keeps only the title.

## Worktrees

- Remove one only when its branch is merged or pushed, it is clean, and no
  program runs in it. `git worktree remove` keeps the branch.
- Other worktrees may borrow its `node_modules` through a link. Look for links
  that point into it before you remove it, and take a link away before the
  folder that holds it, or the packages behind the link go too.
- Unsaved work: write a patch of the changes, an archive of the untracked files
  and the base commit to a dated folder. Leave out `.env*`, nested worktrees and
  `node_modules`. Open the archive once to prove that it reads back.

## Branches

- "Merged" needs proof. After a squash merge the commits are not in the default
  branch, so ask the host for a merged pull request whose head is exactly this
  commit. No proof means keep it.
- Save name and commit of every branch before deleting it, with the command
  that brings it back.

## Merging

- Merge the commit that was reviewed: `gh pr merge --match-head-commit <sha>`.
  A new commit after the review stops the merge.
- One pull request per repo. Many deploys at once fill the runners, and a job
  that hits its time limit looks like a failure. Read why it stopped before
  you change code.
- After the merge follow the deploy to its end and open the live page, or
  request it and read the answer. A page that only forwards, or was last
  changed before the merge, proves nothing: look for the commit it serves.
- A red run on the default branch after the merge is part of the release.
  List every workflow the merge started, not only the deploy.

## Report

One table: repo, what changed, merged or not, live or not, what waits for the
owner. Findings you did not fix go in their own list.
