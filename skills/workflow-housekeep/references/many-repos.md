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
  program runs in it. An open pull request means keep. `git worktree remove`
  keeps the branch, but a detached folder has none: make a branch first unless
  one already holds the commit.
- "Clean" misses ignored files, which go with the folder. List them with
  `git ls-files -o -i --exclude-standard --directory` (`git status --ignored`
  is very slow where packages are linked). Changes that are only line endings
  are not work: check with `git diff --ignore-cr-at-eol`.
- Finding no program in a folder is not proof that none runs. Ask, or skip
  folders with a commit in the last day.
- Dozens of folders: use one script, ask the host about many commits in one
  call, and check each folder again just before you remove it.
- Folders git no longer lists are a separate list. Look inside each one.
- Other worktrees may borrow its `node_modules` through a link. Look for links
  that point into it before you remove it, and take a link away before the
  folder that holds it, or the packages behind the link go too.
- Unsaved work: write a patch of the changes, an archive of the untracked files
  and the base commit to a dated folder. Leave out `.env*`, nested worktrees and
  `node_modules`. Open the archive once to prove that it reads back.

## Branches

- "Merged" needs proof. After a squash merge the commits are not in the default
  branch, so ask the host for a pull request merged into the default branch
  whose head is exactly this commit. A batch release hides more: it is also
  proof when the host lists the commit in such a pull request, when merging it
  into the default branch changes no file, or when a later commit on top of it
  has the same tree as one on the default branch. No proof means keep it.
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
