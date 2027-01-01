# Publishing kenji

How maintainers ship a new npm version. Consumers who want skills **and** slash commands run `npx @kensaurus/skills@latest --all`. `npx skills add kensaurus/skills` installs skills only.

## Prerequisites

- Write access to `kensaurus/skills`
- npm package `@kensaurus/skills` with **Trusted Publisher** configured:
  - Repo: `kensaurus/skills`
  - Workflow: `npm-publish.yml`
  - Permission: `npm publish`

No long-lived `NPM_TOKEN` is required when OIDC is configured.

## Pre-release checklist

1. Bump `version` in `package.json`, `plugin.json`, `gemini-extension.json`, `.cursor-plugin/plugin.json`, and `.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json` `metadata.version` (keep in sync; `check-docs-facts` fails on a mismatch)
2. Add a `[x.y.z]` section to [CHANGELOG.md](../CHANGELOG.md)
3. Run the full gate:

```bash
npm test
```

This runs skill spec validation, count sync, README skill-index sync, the offline routing ratchet for the `/kenji` index, secret scan of every tracked file, MCP pin check, docs-facts check, skill cross-ref check, markdown fence check, completion-gate tests, install smoke test, and the Knip dead-code ratchet (`knip.jsonc`, `--max-issues 0` in default and production mode).

4. Update derived counts if needed: `npm run fix:skills`
5. If any skill `description:` changed, run `npm run eval:routing` first (offline, free), then the trigger evals: `claude plugin eval . --case "route-*" --runs 1 --scaffold --ablation none --no-publish` (real model calls; the misses listed there are known; see [evals/README.md](../evals/README.md)). If a skill body changed, run its task cases and `npm run eval:score`, and put the net improvement and cost per success in the release notes
6. Run the install tests on macOS once: `gh workflow run validate.yml --ref <release branch>`. Pull requests run them on Linux and Windows
7. Refresh pinned versions (`scripts/lib/pack-scan.mjs`, then `npm run fix:launchers`)

## Ship

```bash
# Tag must match package.json version
TAG="v$(node -p "require('./package.json').version")"
gh release create "$TAG" --title "$TAG" --notes "$(cat <<EOF
## Summary
- …

## Install
npx @kensaurus/skills@latest --auto
npx @kensaurus/skills@latest --verify --auto
EOF
)"
```

Creating the release triggers [`.github/workflows/npm-publish.yml`](../.github/workflows/npm-publish.yml), which:

1. Validates skills + counts + MCP pins
2. **Stages** the version with `npm stage publish --provenance` via OIDC. The
   trusted publisher (`kensaurus/skills` · `npm-publish.yml`, set up
   2026-10-01) allows staging only, so nothing is public yet.
3. **You approve it**, with 2FA: npmjs.com → `@kensaurus/skills` → staged
   versions → Approve, or from a terminal (npm ≥ 11.x with `stage`):

   ```bash
   npm stage list @kensaurus/skills
   npm stage approve <stage-id>
   ```

   A release that isn't approved never goes live. Reject a bad one with
   `npm stage reject <stage-id>`.

## Verify

```bash
npm view @kensaurus/skills version
npm view @kensaurus/skills bin
```

Confirm the [GitHub Actions publish run](https://github.com/kensaurus/skills/actions/workflows/npm-publish.yml) succeeded.

## Warn people off a broken version

When a release fixes something that can lose a user's files, deprecate the versions that have the fault, after the fixed one is live. npm then prints the message on install. It needs your npm sign-in and 2FA, and `npm deprecate <range> ""` takes it back.

```bash
npm deprecate "@kensaurus/skills@<2.22.1" "Fixed in 2.22.1: an uninstall could delete a skill of yours with the same name as one of ours. Use npx @kensaurus/skills@latest."
```

## Emergency local publish

Only if CI is broken. Requires a granular npm token with publish access (never commit it):

```bash
npm test
npm publish --access public --//registry.npmjs.org/:_authToken="$NPM_TOKEN"
```

Prefer fixing CI + OIDC over local publishes.

## Optional: Cursor Marketplace

Official marketplace submission uses the same repo — [`.cursor-plugin/plugin.json`](../.cursor-plugin/plugin.json) at the root. Submit at https://cursor.com/marketplace/publish after each meaningful release; Cursor reviews manually.

## Optional: Claude Code plugin

This repo is already a marketplace: `.claude-plugin/marketplace.json` + `.claude-plugin/plugin.json`. Users can add it with `/plugin marketplace add kensaurus/skills`.

To apply to Anthropic’s **community** catalog (separate from this repo marketplace):

1. `claude plugin validate .` (and `claude plugin validate . --strict`)
2. Submit the plugin at https://claude.ai/directory/manage (needs a paid plan)

Do not claim community-catalog listing until that page shows the plugin.
