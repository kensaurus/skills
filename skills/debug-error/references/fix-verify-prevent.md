# Fix, verify, prevent

Read this only when the user asked for a fix, not only the cause. It continues
`debug-error` after Phase 4, once the root cause is stated with evidence.

## Contents

- [Phase 5: Fix](#phase-5-fix)
- [Phase 6: Verify](#phase-6-verify)
- [Phase 7: Prevent](#phase-7-prevent)
- [Fix checklist](#fix-checklist)

## Phase 5: Fix

### Anti-Pattern Checklist

Do NOT apply these as the sole fix:
- Adding `?.` to suppress a TypeError → fix why the value is null
- Wrapping in try/catch and swallowing → fix the underlying error
- Adding `?? []` fallback → handle loading/error states explicitly
- Adding `if` guards at the consumer → fix the producer

### Fix Principles

1. Fix at the root cause layer, not the crash site (unless they're the same)
2. Make invalid state unrepresentable
3. Follow existing project conventions
4. If the fix touches a shared function, verify all callers
5. Fix this bug only. Pre-existing bugs you notice go in the report as follow-ups, not in the diff. The feedback-loop script stays out of the repo unless it becomes the Phase-6 regression test in a place the repo already keeps tests. Edit surgically; do not rewrite files.

## Phase 6: Verify

### Test the Fix

- [ ] Phase 1 feedback loop re-run and now green (paste the invocation + output)
- [ ] Minimised repro converted into a regression test at a correct seam — one
      that exercises the real bug pattern; if no correct seam exists, document
      that as an architectural finding instead of writing a false-confidence test
- [ ] Test suite run where one exists, output pasted

### Regression Check

```bash
# Run the repo's own test script first (package.json scripts, Makefile, CI workflow)
npm test
# Or framework-specific
pytest
cargo test
go test ./...
```

## Phase 7: Prevent

### Add Monitoring

If the bug could recur in a different form, add monitoring:
- Custom Sentry context for the affected code path
- Breadcrumbs for key user actions
- Structured logging for data flow checkpoints

### Document Non-Obvious Fixes

If the bug was caused by a non-obvious interaction, add a comment explaining the constraint:
```typescript
// Profile can be null for users who haven't completed onboarding.
// The API returns null (not 404) in this case. See: ISSUE-123.
```

## Fix checklist

```markdown
**Fix:**
- [ ] Fix addresses root cause (not symptoms)
- [ ] No anti-patterns used as sole fix
- [ ] Side effects checked (other callers)
- [ ] Tests pass

**Prevention:**
- [ ] Monitoring added (if applicable)
- [ ] Documentation updated (if non-obvious)
```
