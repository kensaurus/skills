#!/usr/bin/env bash
# A small shop app as a git repo with uncommitted work: the workspace of every
# route-* case. In an empty folder Claude asks where the project is and no skill
# has anything to do, so the case measured the folder, not the description.
# It has about 150 files on purpose: in an 8-file app Claude reads everything
# and answers at once, which is right there and says nothing about routing.
# Sourced by each case's fixture.sh; runs in the empty workspace.
set -euo pipefail
mkdir -p src/api src/checkout src/projects src/lib test

cat > package.json <<'JSON'
{
  "name": "corner-shop",
  "version": "1.4.0",
  "private": true,
  "type": "module",
  "scripts": { "dev": "next dev", "build": "next build", "typecheck": "tsc --noEmit", "lint": "eslint .", "test": "vitest run" },
  "dependencies": { "@tanstack/react-query": "^4.36.1", "bcryptjs": "^2.4.3", "next": "^15.1.0", "react": "^19.0.0", "react-dom": "^19.0.0", "zod": "^3.23.8" },
  "devDependencies": { "eslint": "^9.17.0", "typescript": "^5.7.2", "vitest": "^2.1.8" }
}
JSON
cat > README.md <<'MD'
# Corner Shop

A small shop with project accounts. Next.js, React Query, Zod.
MD
cat > src/lib/db.ts <<'TS'
export type User = { id: string; email: string; passwordHash: string };
export type Project = { id: string; name: string; memberIds: string[] };
export const users = new Map<string, User>();
export const projects = new Map<string, Project>();
TS
cat > src/api/login.ts <<'TS'
import bcrypt from "bcryptjs";
import { users } from "../lib/db";

export async function login(email: string, password: string) {
  const user = [...users.values()].find((u) => u.email === email);
  if (!user) return { status: 401 };
  const ok = await bcrypt.compare(user.passwordHash, password);
  return ok ? { status: 200, userId: user.id } : { status: 401 };
}
TS
cat > src/checkout/CheckoutPage.tsx <<'TS'
import { useQuery } from "@tanstack/react-query";
import type { Cart } from "../modules/cart/service";
import { CartSummary } from "./CartSummary";
import { toSummary } from "./summary";

export function CheckoutPage({ cartId }: { cartId: string }) {
  const { data, isLoading } = useQuery<Cart>(["cart", cartId], () => fetch(`/api/carts/${cartId}`).then((r) => r.json()));
  if (isLoading || !data) return <p>Loading</p>;
  return <CartSummary {...toSummary(data)} />;
}
TS
cat > src/projects/notify.ts <<'TS'
import { projects, users } from "../lib/db";
import { sendEmail } from "../lib/email";

export async function notifyProject(projectId: string, subject: string) {
  const project = projects.get(projectId);
  if (!project) return;
  for (const id of project.memberIds) {
    const user = users.get(id);
    if (user) await sendEmail(user.email, subject);
  }
}
TS
cat > src/lib/email.ts <<'TS'
export async function sendEmail(to: string, subject: string) {
  await fetch(process.env.MAIL_URL!, { method: "POST", body: JSON.stringify({ to, subject }) });
}
TS
cat > test/login.test.ts <<'TS'
import { expect, test } from "vitest";
import { login } from "../src/api/login";

test("unknown user gets 401", async () => {
  expect((await login("nobody@example.com", "x")).status).toBe(401);
});
TS

cat > src/checkout/summary.ts <<'TS'
import type { Cart } from "../modules/cart/service";
import { priceLine } from "../modules/pricing/service";

export function toSummary(cart: Cart) {
  const lines = cart.lines.map((l) => ({ ...l, price: priceLine(l) }));
  return { lines, total: lines.reduce((sum, l) => sum + l.price.net.amount, 0) };
}
TS
cat > src/checkout/CartSummary.tsx <<'TS'
import type { toSummary } from "./summary";

export function CartSummary({ lines, total }: ReturnType<typeof toSummary>) {
  return <section>{lines.map((l) => <p key={l.sku}>{l.sku} x {l.qty}: {l.price.net.amount}</p>)}<b>{total}</b></section>;
}
TS

# Feature modules, all with the same four files.
for m in account address audit billing cart catalog category coupon currency delivery export inventory invoice locale media member order payment permission pricing project refund report return review search session shipping stock tax team warehouse webhook wishlist; do
  T="$(printf '%s' "${m:0:1}" | tr '[:lower:]' '[:upper:]')${m:1}"
  mkdir -p "src/modules/$m"
  printf 'import { z } from "zod";\n\nexport const %sSchema = z.object({ id: z.string(), ownerId: z.string(), updatedAt: z.string() });\nexport type %sRow = z.infer<typeof %sSchema>;\n' "$m" "$T" "$m" > "src/modules/$m/schema.ts"
  printf 'import type { %sRow } from "./schema";\n\nconst rows = new Map<string, %sRow>();\nexport const find%s = (id: string) => rows.get(id);\nexport const save%s = (row: %sRow) => rows.set(row.id, row);\n' "$T" "$T" "$T" "$T" "$T" > "src/modules/$m/repo.ts"
  printf 'import { find%s } from "./repo";\n\nexport function get%s(id: string, userId: string) {\n  const row = find%s(id);\n  return row && row.ownerId === userId ? row : null;\n}\n' "$T" "$T" "$T" > "src/modules/$m/service.ts"
  printf 'import { get%s } from "./service";\n\nexport async function GET(req: Request, ctx: { params: { id: string } }) {\n  const row = get%s(ctx.params.id, req.headers.get("x-user-id") ?? "");\n  return row ? Response.json(row) : new Response(null, { status: 404 });\n}\n' "$T" "$T" > "src/modules/$m/route.ts"
done
cat > src/modules/cart/service.ts <<'TS'
export type CartLine = { sku: string; qty: number; region: string };
export type Cart = { id: string; lines: CartLine[] };

export async function getCart(id: string): Promise<Cart> {
  const res = await fetch(`${process.env.CART_URL}/carts/${id}`);
  return (await res.json()) as Cart;
}
TS
cat > src/modules/pricing/service.ts <<'TS'
import type { CartLine } from "../cart/service";
import { taxFor } from "../tax/service";
import { listPrice } from "./list";

export function priceLine(line: CartLine) {
  const list = listPrice(line.sku);
  return taxFor(line.region, { amount: list * line.qty, currency: "EUR" });
}
TS
cat > src/modules/pricing/list.ts <<'TS'
const prices: Record<string, number> = { "MUG-01": 1200, "TEE-02": 2500, "BAG-03": 4800 };
export const listPrice = (sku: string) => prices[sku] ?? 0;
TS
cat > src/modules/tax/service.ts <<'TS'
type Money = { amount: number; currency: string };
const rates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export function taxFor(region: string, gross: Money): { net: Money; tax: Money } {
  const rate = rates[region];
  if (rate === undefined) return {} as { net: Money; tax: Money };
  const net = Math.round(gross.amount / (1 + rate));
  return { net: { ...gross, amount: net }, tax: { ...gross, amount: gross.amount - net } };
}
TS

git init -q -b main .
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -q -m "feat: shop with login, checkout and project email"

# Uncommitted work, for the cases about a branch, a diff or a working tree.
git switch -q -c feat/cart-count
cat > src/checkout/count.ts <<'TS'
export const countItems = (lines: { qty: number }[]) => lines.reduce((n, l) => n + l.qty, 0);
TS
sed -i 's/Next.js, React Query, Zod\./Next.js, React Query and Zod. The cart shows an item count./' README.md
