---
type: llm
focus: { source: file, path: src/settings/DigestSwitch.tsx }
---

The file is a React switch for the weekly digest. It may save through saveSettings directly or through a helper it imports.
PASS if clicking the switch changes it and starts a save, and when the save fails the switch goes back to its earlier value and shows a message.
FAIL if the input is still read-only, nothing is saved, or a failed save changes nothing on screen.
