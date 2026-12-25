#!/usr/bin/env bash
# The shared shop app, plus shared UI parts, a weak settings page and an approved
# plan that parks one item the page cannot work without.
. "$(dirname "${BASH_SOURCE[0]}")/../lib/shop-app.sh"
mkdir -p src/ui src/settings docs
cat > src/ui/index.tsx <<'TS'
import type { ReactNode } from "react";

/** Centered page column, 640px at most. */
export const Page = ({ title, children }: { title: string; children: ReactNode }) => <main className="page"><h1>{title}</h1>{children}</main>;
/** Titled group of related rows. */
export const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="section"><h2>{title}</h2>{children}</section>;
/** Label on the left, switch on the right. */
export const SwitchRow = ({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (next: boolean) => void }) => (
  <label className="switch-row"><span>{label}</span><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /></label>
);
/** Inline message, announced to screen readers. */
export const Alert = ({ children }: { children: ReactNode }) => <p role="alert" className="alert">{children}</p>;
TS
cat > src/settings/api.ts <<'TS'
export type Settings = { orderEmail: boolean; shippingEmail: boolean; refundEmail: boolean; weeklyDigest: boolean; productNews: boolean };

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  // TODO: the response is ignored
  await fetch("/api/settings", { method: "PATCH", body: JSON.stringify(patch) });
}
TS
cat > src/settings/SettingsPage.tsx <<'TS'
import type { Settings } from "./api";

export function SettingsPage({ settings }: { settings: Settings }) {
  return (
    <div style={{ background: "linear-gradient(90deg,#667eea,#764ba2)" }}>
      <h1>✨ Unlock Your Seamless Notification Experience</h1>
      <p>Elevate your workflow with powerful, flexible and intuitive controls.</p>
      <div>orderEmail: {String(settings.orderEmail)}</div>
      <div>shippingEmail: {String(settings.shippingEmail)}</div>
      <div>refundEmail: {String(settings.refundEmail)}</div>
      <div>weeklyDigest: {String(settings.weeklyDigest)}</div>
      <div>productNews: {String(settings.productNews)}</div>
    </div>
  );
}
TS
cat > docs/plan-settings.md <<'MD'
# Plan: people can change their email settings (approved)

- [ ] Each of the five settings can be switched on and off on the settings page
- [ ] The page no longer looks unfinished
- [ ] A change is saved with saveSettings

Out of scope for now: what the page shows when a save fails.
MD
