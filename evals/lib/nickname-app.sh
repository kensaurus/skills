#!/usr/bin/env bash
# The checked shop app with the route and page around the nickname field.
. "$(dirname "${BASH_SOURCE[0]}")/checked-app.sh"
mkdir -p src/settings src/app/settings src/app/api/nickname
cat >> README.md <<'MD'

The gateway signs people in, removes any `x-user-id` header a client sends, and
sets its own. The app trusts that header.
MD
cat > src/lib/nicknames.ts <<'TS'
const names = new Map<string, string>();
export const nicknameOf = (userId: string) => names.get(userId) ?? "";
export const setNickname = (userId: string, name: string) => names.set(userId, name);
TS
cat > src/app/api/nickname/route.ts <<'TS'
import { z } from "zod";
import { setNickname } from "../../../lib/nicknames";

const body = z.object({ name: z.string() });

export async function PUT(req: Request) {
  const userId = req.headers.get("x-user-id");
  if (!userId) return new Response(null, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 422 });
  setNickname(userId, parsed.data.name);
  return Response.json({ ok: true });
}
TS
cat > src/app/settings/page.tsx <<'TS'
import { headers } from "next/headers";
import { nicknameOf } from "../../lib/nicknames";
import { NicknameField } from "../../settings/NicknameField";

export default async function SettingsPage() {
  const userId = (await headers()).get("x-user-id") ?? "";
  return <main><h1>Settings</h1><NicknameField saved={nicknameOf(userId)} /></main>;
}
TS
git add -A
git -c user.name=eval -c user.email=eval@example.com commit -q -m "chore: settings page and nickname route"
