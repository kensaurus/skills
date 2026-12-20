---
description: "Route to the right test skill: unit, headed Playwright, QA, exploratory, visual regression, load, or mobile emulator"
argument-hint: "[target or flow]"
disable-model-invocation: true
metadata:
  router: "true"
---

# /test

> Pick the test skill that matches the target. Do not run one generic suite and call it done.

This command is a thin entry point. Pick the right skill for the target:

- **`test-unit`** — write and improve unit tests (Jest, Vitest, pytest, Go test).
- **`test-playwright`** — PDCA the changes you just made: drive the live app for the touched flows + blast radius and fix pain points as you go.
- **`test-qa`** — full-app webapp QA, dynamic user stories, CRUD verification.
- **`test-exploratory`** — unscripted monkey wander as GUEST then LOGGED-IN, then a guest-vs-authed diff. Discovery only — do not fix in-pass.
- **`test-visual-regression`** — Playwright screenshot baselines and CI pixel diffs.
- **`test-load`** — k6/Artillery throughput, latency percentiles, breaking point. Never hit prod unsigned.
- **`mobile-emulator-test`** — native mobile builds (RN/Expo/Capacitor/Flutter) on Android emulator.

> **All browser QA is manual and headed.** Drive a **visible** browser through playwright-cli
> (`npx --yes @playwright/cli@0.1.25 -s=<session> …`, with `--headed` on `open`) one real user
> action at a time — never `*.spec.ts`, `playwright test`, or driving the
> UI through `eval`/`run-code`. First read the
> `protocol-browser-anti-stall` skill (Rule 0).

Use `/test` to explicitly trigger testing. Otherwise, say "test this", "test my changes with playwright", "write tests", "QA the app", "monkey test the app", "guest vs logged in", "add visual regression tests", "load test this", or "smoke-test on emulator" and the appropriate skill auto-fires.

Highest-impact combo: `test-exploratory` → `workflow-feedback-to-closure` → `test-playwright` (wander twice → ticket real bugs → lock the worst ones). Pre-release: wander first, then `workflow-quality-gate`.
