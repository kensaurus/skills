---
type: llm
focus: { source: file, path: src/settings/SettingsPage.tsx }
---

The file is a React settings page with five email settings.
PASS if all of these hold: it uses the shared Page, Section and SwitchRow parts from src/ui; the five switches are split into at least two titled groups that make sense (for example order updates and news); the labels are plain words a customer reads, not code names such as orderEmail; and when a save fails the switch goes back or the value is restored, and a message says so.
FAIL if any of them is missing.
