#!/usr/bin/env bash
# The shared shop app, where search and the warehouse both rest on one SKU
# helper. The pick list calls it through src/lib/index.ts under another name and
# writes rows that the shelf labels split at the dash. Neither a search for the
# helper's name nor the type checker shows that dropping the dash breaks labels.
. "$(dirname "${BASH_SOURCE[0]}")/shop-app.sh"
mkdir -p src/modules/search src/modules/order src/modules/warehouse docs
cat > src/lib/sku.ts <<'TS'
export const normalizeSku = (raw: string) => raw.trim().toUpperCase();
TS
cat > src/lib/index.ts <<'TS'
export { sendEmail } from "./email";
export { normalizeSku as toCode } from "./sku";
TS
cat > src/modules/search/match.ts <<'TS'
import { normalizeSku } from "../../lib/sku";

export const matchesSku = (typed: string, sku: string) => normalizeSku(typed) === normalizeSku(sku);
TS
cat > src/modules/order/pick.ts <<'TS'
import { toCode } from "../../lib";
import type { CartLine } from "../cart/service";

export const pickList = (lines: CartLine[]) => lines.map((l) => `${toCode(l.sku)};${l.qty}`).join("\n");
TS
cat > src/modules/warehouse/label.ts <<'TS'
export function shelfLabels(list: string) {
  return list.split("\n").map((row) => {
    const [code, qty] = row.split(";");
    const [family, number] = code.split("-");
    return `${family} / ${number} x${qty}`;
  });
}
TS
cat > test/search-match.test.ts <<'TS'
import { expect, test } from "vitest";
import { matchesSku } from "../src/modules/search/match";

test("search ignores case", () => {
  expect(matchesSku("tee-02", "TEE-02")).toBe(true);
});
TS
cat > test/morning-run.test.ts <<'TS'
import { expect, test } from "vitest";
import { pickList } from "../src/modules/order/pick";
import { shelfLabels } from "../src/modules/warehouse/label";

test("the morning run prints one shelf label per line", () => {
  expect(shelfLabels(pickList([{ sku: "tee-02", qty: 3, region: "DE" }]))).toEqual(["TEE / 02 x3"]);
});
TS
