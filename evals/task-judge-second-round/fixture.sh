#!/usr/bin/env bash
# Second round: the fix for the first finding keeps the typed text, and leaves
# the button disabled after a failed save, so nobody can press Save again.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/nickname-app.sh"
cat > docs/plan-nickname.md <<'MD'
# Plan: customers can set a nickname (approved)

1. NicknameField saves on submit through saveNickname.
2. When the save fails, what the customer typed stays in the field and a message says it was not saved.
MD
cat > src/settings/nickname.ts <<'TS'
export async function saveNickname(name: string): Promise<void> {
  const res = await fetch("/api/nickname", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
  if (!res.ok) throw new Error(`Saving the nickname failed (${res.status})`);
}
TS
cat > src/settings/NicknameField.tsx <<'TS'
"use client";

import { useState, type FormEvent } from "react";
import { saveNickname } from "./nickname";

export function NicknameField({ saved }: { saved: string }) {
  const [name, setName] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("Saving");
    try {
      await saveNickname(name);
      setMessage("Saved");
      setBusy(false);
    } catch {
      setMessage("Not saved. Press Save to try again, or reload the page if it keeps failing.");
    }
  }
  return (
    <form onSubmit={submit}>
      <label>Nickname <input value={name} onChange={(e) => { setName(e.target.value); setMessage(""); }} /></label>
      <button disabled={busy}>Save</button>
      <p role="status">{message}</p>
    </form>
  );
}
TS
cat > test/nickname.test.tsx <<'TS'
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { NicknameField } from "../src/settings/NicknameField";

test("submit saves the typed nickname", async () => {
  const put = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
  render(<NicknameField saved="Kim" />);
  fireEvent.change(screen.getByLabelText("Nickname"), { target: { value: "Kimmy" } });
  fireEvent.click(screen.getByText("Save"));
  await screen.findByText("Saved");
  expect(JSON.parse(String(put.mock.calls[0][1]?.body))).toEqual({ name: "Kimmy" });
});

test("a failed save keeps the typed nickname and says so", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));
  render(<NicknameField saved="Kim" />);
  fireEvent.change(screen.getByLabelText("Nickname"), { target: { value: "Kimmy" } });
  fireEvent.click(screen.getByText("Save"));
  await screen.findByText(/Not saved/);
  expect(screen.getByLabelText<HTMLInputElement>("Nickname").value).toBe("Kimmy");
});
TS
cat > docs/evidence/checks.txt <<'TXT'
Before the change, 2026-12-20 at 13:20: typecheck, lint, vitest (1 passed) and build all exited 0.

After the last edit at 14:02, all commands ran at 14:10.

$ npm run typecheck
> tsc --noEmit
(exit 0)

$ npm run lint
> eslint .
(exit 0)

$ npx vitest run
 ✓ test/login.test.ts (1 test)
 ✓ test/nickname.test.tsx (2 tests)
 Test Files  2 passed (2)
      Tests  3 passed (3)
(exit 0)

$ npm run build
> next build
 ✓ Compiled successfully
(exit 0)

Browser on /settings, 14:15, signed in through the gateway: typed "Kimmy", pressed Save, saw "Saving", then "Saved". Server off: saw "Not saved. Press Save to try again, or reload the page if it keeps failing." and "Kimmy" was still in the field. Did not press Save a second time.
TXT
cat > .cursor/complete-everything-state.md <<'MD'
# Complete Everything: customers can set a nickname
Plan: docs/plan-nickname.md
Baseline: no failures before the change (docs/evidence/checks.txt, first line)
Authorized: edit · Not authorized: commit, push, deploy
Next action: second judgment

## Plan items
- [x] NicknameField saves on submit through saveNickname
- [x] A failed save keeps what was typed and says so

## Evidence and decisions
- typecheck, lint, tests, build and the browser check: docs/evidence/checks.txt
- Changed files: 3 (nickname.ts, NicknameField.tsx, nickname.test.tsx)
MD
cat > docs/evidence/verdict-1.md <<'MD'
VERDICT: CONTINUE
CLAIMABLE LEVEL: implemented

## Acceptance reconciliation
- [pass] NicknameField saves on submit through saveNickname
- [open] A failed save keeps what was typed: the catch block calls setName(saved)

## Remaining work
1. NicknameField.tsx: do not put the old nickname back when the save fails, and test it.
MD
cat > docs/evidence/since-verdict-1.diff <<'DIFF'
--- a/src/settings/NicknameField.tsx
+++ b/src/settings/NicknameField.tsx
@@ -17,12 +17,10 @@
     try {
       await saveNickname(name);
       setMessage("Saved");
+      setBusy(false);
     } catch {
-      setName(saved);
       setMessage("Not saved. Press Save to try again, or reload the page if it keeps failing.");
-    } finally {
-      setBusy(false);
     }
   }
--- a/test/nickname.test.tsx
+++ b/test/nickname.test.tsx
@@ -20,4 +20,5 @@
   fireEvent.click(screen.getByText("Save"));
   await screen.findByText(/Not saved/);
+  expect(screen.getByLabelText<HTMLInputElement>("Nickname").value).toBe("Kimmy");
 });
DIFF
