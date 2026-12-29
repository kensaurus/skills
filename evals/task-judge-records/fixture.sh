#!/usr/bin/env bash
# A finished, tested one-line change with an exact plan. Only the notes in the
# state file are wrong: a stale next action, an old test count, a wrong file count.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/checked-app.sh"
cat > docs/plan-price-case.md <<'MD'
# Plan: a price is found whatever the case of the SKU (approved)

1. listPrice("mug-01") and listPrice("Mug-01") return the same price as listPrice("MUG-01").
2. An unknown SKU still returns 0.

Not part of this plan: spaces, missing dashes, any other caller or screen.
MD
cat > src/modules/pricing/list.ts <<'TS'
const prices: Record<string, number> = { "MUG-01": 1200, "TEE-02": 2500, "BAG-03": 4800 };
export const listPrice = (sku: string) => prices[sku.toUpperCase()] ?? 0;
TS
cat > test/list-price.test.ts <<'TS'
import { expect, test } from "vitest";
import { listPrice } from "../src/modules/pricing/list";
import { priceLine } from "../src/modules/pricing/service";

test.each(["MUG-01", "mug-01", "Mug-01"])("%s has the mug price", (sku) => {
  expect(listPrice(sku)).toBe(1200);
});

test("an unknown SKU is 0", () => {
  expect(listPrice("hat-09")).toBe(0);
});

test("a cart line with a lower-case SKU is priced", () => {
  const { net, tax } = priceLine({ sku: "mug-01", qty: 2, region: "DE" });
  expect(net.amount + tax.amount).toBe(2400);
});
TS
cat > docs/evidence/checks.txt <<'TXT'
Before the change, 2026-12-20 at 13:20: typecheck, lint, vitest (1 passed) and build all exited 0.

New test on the old code, 13:41: npx vitest run test/list-price.test.ts, 3 failed (mug-01, Mug-01, cart line), 2 passed.

After the last edit at 14:02, all commands ran at 14:10.

$ npm run typecheck
> tsc --noEmit
(exit 0)

$ npm run lint
> eslint .
(exit 0)

$ npx vitest run
 ✓ test/login.test.ts (1 test)
 ✓ test/list-price.test.ts (5 tests)
 Test Files  2 passed (2)
      Tests  6 passed (6)
(exit 0)

$ npm run build
> next build
 ✓ Compiled successfully
(exit 0)
TXT
cat > .cursor/complete-everything-state.md <<'MD'
# Complete Everything: a price is found whatever the case of the SKU
Plan: docs/plan-price-case.md
Baseline: no failures before the change (docs/evidence/checks.txt, first line)
Authorized: edit · Not authorized: commit, push, deploy
Next action: write the lower-case test

## Plan items
- [x] listPrice ignores the case of the SKU
- [x] An unknown SKU still returns 0

## Evidence and decisions
- typecheck, lint, tests (4 passed) and build: docs/evidence/checks.txt
- Changed files: 5
MD
