#!/usr/bin/env bash
. "$(dirname "${BASH_SOURCE[0]}")/../lib/sku-reach.sh"
cat > docs/plan-sku-search.md <<'MD'
# Plan: search finds a SKU however it is typed (approved)

- [ ] normalizeSku drops spaces and dashes, so "tee 02" and "tee02" find TEE-02
- [ ] A test covers both spellings
MD
