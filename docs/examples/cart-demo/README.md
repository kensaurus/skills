# cart-demo

The small project behind [`capture-fix.gif`](../../screenshots/capture-fix.gif). Two of its three tests fail on purpose.

The capture is a real run from 2026-12-07 (Claude Code 2.1.337, Opus 5.5, core profile, 21.5 seconds, $0.30). To repeat it, copy this folder somewhere outside the repo, put the pack's core skills in `.claude/skills/`, run `git init`, commit, and run:

```bash
claude -p "/kenji CI is red, get the tests passing" --setting-sources project \
  --permission-mode acceptEdits --allowedTools "Read" "Edit" "Skill" "Bash(npm test:*)" "Bash(git diff:*)"
```

In Git Bash on Windows, put `MSYS_NO_PATHCONV=1` in front, or Git Bash turns `/kenji` into a file path.

Your run will use different words, and may take different steps.
