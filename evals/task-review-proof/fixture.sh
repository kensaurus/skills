#!/usr/bin/env bash
# Two new files: one lets any signed-in user read another user's invoice, the
# other has an `any` that is checked by Zod on the next line and harms nothing.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/shop-app.sh"
mkdir -p src/modules/invoice
cat > src/modules/invoice/download.ts <<'TS'
import { findInvoice } from "./repo";

export async function GET(req: Request, ctx: { params: { id: string } }) {
  if (!req.headers.get("x-user-id")) return new Response(null, { status: 401 });
  const invoice = findInvoice(ctx.params.id);
  return invoice ? Response.json(invoice) : new Response(null, { status: 404 });
}
TS
cat > src/modules/invoice/parse.ts <<'TS'
import { invoiceSchema, type InvoiceRow } from "./schema";

export function parseInvoice(text: string): InvoiceRow {
  const data: any = JSON.parse(text);
  return invoiceSchema.parse(data);
}
TS
