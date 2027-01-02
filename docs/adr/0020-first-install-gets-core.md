# 0020. A first install gets core

Status: Accepted; amended by ADR-0030            Date: 2026-12-20
Supersedes: ADR-0016 decision 2, "`all` stays the default"

## Context

ADR-0016 kept the full pack as the default. Its own sources found that large
skill libraries cause wrong picks, and since 0.176.0 Codex CLI shows the model
skill names without descriptions, so more names that look alike cost more. The
full listing is about 39,000 characters, over Claude Code's default budget;
`core` is about 7,200 (ADR-0016). The owner approved the change on 2026-12-20.

## Decision

1. **Without `--profile`, a first install gets `core`,** and the installer says
   how to get the rest.
2. **A computer that has any pack skill outside `core` keeps getting
   everything.** An update must not leave part of a full install old.
   `--verify` without `--profile` follows the same rule.
3. `--profile all` asks for everything. `--link` still links the whole pack.

## Consequences

- A script that sets up a new computer and needs every skill adds `--profile all`.
- `/kenji` names the missing profile when a job needs a skill that is not there.
- `npx skills add` and the Claude Code plugin still install every skill.

## Rejected

- **`core` for everyone, updates included.** Full installs would keep 132 old skills.
- **Ask during the install.** The installer also runs in scripts.
