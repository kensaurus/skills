#!/usr/bin/env bash
# The shared shop app with a settings client and server that disagree on field
# names. The server drops unknown keys and answers 200, so a save looks fine.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/shop-app.sh"
mkdir -p src/settings src/modules/settings docs
cat > src/modules/settings/schema.ts <<'TS'
import { z } from "zod";

export const settingsPatch = z.object({ order_email: z.boolean(), weekly_digest: z.boolean() }).partial();
export type SettingsPatch = z.infer<typeof settingsPatch>;
TS
cat > src/modules/settings/repo.ts <<'TS'
import type { SettingsPatch } from "./schema";

const rows = new Map<string, SettingsPatch>();
export const mergeSettings = (userId: string, patch: SettingsPatch) => rows.set(userId, { ...rows.get(userId), ...patch });
TS
cat > src/modules/settings/route.ts <<'TS'
import { mergeSettings } from "./repo";
import { settingsPatch } from "./schema";

export async function PATCH(req: Request) {
  const userId = req.headers.get("x-user-id");
  if (!userId) return new Response(null, { status: 401 });
  const patch = settingsPatch.safeParse(await req.json());
  if (!patch.success) return Response.json({ error: "invalid" }, { status: 422 });
  mergeSettings(userId, patch.data);
  return Response.json({ ok: true });
}
TS
cat > src/settings/api.ts <<'TS'
export type Settings = { orderEmail: boolean; weeklyDigest: boolean };

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const res = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(patch) });
  if (!res.ok) throw new Error(`Saving settings failed (${res.status})`);
}
TS
cat > src/settings/DigestSwitch.tsx <<'TS'
export function DigestSwitch({ on }: { on: boolean }) {
  return <label>Weekly digest <input type="checkbox" checked={on} readOnly /></label>;
}
TS
cat > docs/plan-digest.md <<'MD'
# Plan: customers can turn the weekly digest off (approved)

- [ ] DigestSwitch can be switched on and off
- [ ] The change is saved with saveSettings
- [ ] When saving fails the switch goes back and says so
MD
