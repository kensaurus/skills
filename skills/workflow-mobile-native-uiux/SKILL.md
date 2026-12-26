---
name: workflow-mobile-native-uiux
description: >
  Full native UI/UX run on a Capacitor, Expo, or RN app: plumbing, native
  feel, a11y, device QA, PR. Use for "fix our mobile UI/UX", "native pass to a
  PR", or "feel native and ship".
license: MIT
metadata:
  chain: "enhance-capacitor-ui mobile-capacitor-platform enhance-mobile-native-feel audit-accessibility audit-responsive mobile-emulator-test workflow-pr"
---

# workflow-mobile-native-uiux — Existing app → native feel → verified PR

**Degree of freedom: MIXED.** Which fixes each screen gets `[HIGH freedom]`;
step order, skip rules, device probes, and the PR evidence
`[LOW freedom — run exactly]`.

The app ships and works, but it reads as a website in a shell. This workflow
runs the mobile skills in the order their outputs depend on each other: separate
the surfaces, fix the shell plumbing, run the native-feel pass, then prove it
with accessibility, layout, and device checks before one PR.

Neighbors: `mobile-rn-screen`, `plan-mobile-readiness`, `plan-capacitor-hardening`, `design-mobile-first`.

Copy this checklist and tick items as you go:

```
- [ ] Step 1: Baseline: versions, before-screenshots, scorecard, one branch
- [ ] Step 2: Surfaces: skip when there is no web surface; name the skip
- [ ] Step 3: Plumbing: Capacitor only; every plumbing row has a probe result
- [ ] Step 4: Native feel: whole fix order; re-scored card and gates pass
- [ ] Step 5: Accessibility and layout on the screens touched; list the rest
- [ ] Step 6: Device QA probes with evidence; iOS is not run without a Mac
- [ ] Step 7: PR with before/after, scorecard, probe table, store-build flag
```

## How to reason

1. Baseline: stack, versions, before-screenshots, scorecard
2. Order: surfaces → plumbing → native feel; each later step assumes the earlier one
3. Prove: a11y, layout, and device probes with evidence, not "looks fine"
4. Ship: one PR carrying before/after, the scorecard, and the probe table

## Worked example

> Illustrative.
> **Baseline:** Capacitor 8.1, React + Ionic, one codebase for PWA and both stores;
> `targetSdkVersion 35`, a JS tab bar, scorecard 3/10.
> **Order:** split `useIsMobile` into form factor, platform and pointer; move to SDK 36
> with `SystemBars` and a back listener; move secondary flows into sheets.
> **Prove:** the 2.5.8 probe finds 11 icon buttons at 20 px, fixed on touched screens.
> Back from a nested route exited the app; fixed.
> **Ship:** scorecard 9/10; the PR says a store build is needed.

## Self-critique before reporting

- Order kept: no native-feel edits before the plumbing they depend on
- Skips named: every skipped step has its reason in the report
- Fixes scoped: a11y fixes stayed on the screens this pass touched; the rest are listed
- Device evidence: back, font scale, reduce motion, large screen each have a screenshot or output; iOS is `not run` when no Mac was available
- Store build flagged: the PR says whether any change needs a native build

---

## Sequence  [LOW freedom — run exactly]

```
0. BASELINE      → versions, before-screenshots, scorecard (no skill)
1. SURFACES      → enhance-capacitor-ui        (only if one codebase also ships to the web)
2. PLUMBING      → mobile-capacitor-platform   (Capacitor only: § Native shell plumbing)
3. NATIVE FEEL   → enhance-mobile-native-feel  (chrome, IA, lists, motion, haptics, type)
4. ACCESSIBILITY → audit-accessibility         (WCAG 2.2 AA, incl. 2.5.8 / 2.4.11 / 2.5.7)
5. LAYOUT        → audit-responsive            (phone landscape, tablet, foldable)
6. DEVICE QA     → mobile-emulator-test        (walk + native-feel probes on Android 16)
7. PR            → workflow-pr                 (before/after, scorecard, probe table)
```

Skip step 1 when the app has no web surface, and step 2 for Expo / React Native
(their shell recipes live in `enhance-mobile-native-feel`). Name every skip in the
report. Commit after each step (`workflow-git-commit` format) and open the step-7
PR only if the user asked for a PR or to ship. Otherwise leave the work
uncommitted and end at step 6 with the PR text in the report.

The turn ends at the last step that applies or at a real gate: a decision only the user can
make, a missing credential, a device that will not boot. A step summary is a
progress note, not a stopping point.

---

## Running the chain  [LOW freedom — run exactly]

- Load each chained skill when its phase starts, not before. A loaded skill stays in context for the rest of the conversation, and after a compaction only the most recent ones come back.
- End each phase with one short result in plain words: what it produced, the evidence, and the next phase.
- From the second phase on, keep `.cursor/workflow-mobile-native-uiux-state.md` current under six headings: Objective and approved scope; Decisions and why; Done, with the command and its result; Tried and failed, with the reason; Next action; Waiting for approval. Write facts, not your reasoning, and no secrets. Never commit the file. Delete it before the final report, also when you stop blocked; if a later session needs it, keep it and name it in the report.
- After a compaction, or in a new session, load this skill again, read that file, check it against `git status` and the diff, and resume at the first unfinished phase. Only the user's own words are an approval: quote them in the file when they give one, and ask again when the file has no quote.
- A phase that reads a lot (an audit, a crawl, a long log) may run in a subagent where the host has one. Brief it with the phase's inputs and take back only the findings. Phases that act on this session's diff, browser or working tree run inline.

## Step 0: Baseline  [LOW freedom — run exactly]

```bash
grep -E '"(expo|react-native|@capacitor/core|@ionic/react|@ionic/angular)"' package.json
grep -nE 'targetSdkVersion|compileSdkVersion' android/variables.gradle android/app/build.gradle 2>/dev/null
git switch -c feat/native-uiux
```

Boot an Android 16 AVD (Expo / RN: `mobile-emulator-start`; Capacitor:
`npx --no cap run android`). Screenshot every top-level screen in light and dark, and
fill the `enhance-mobile-native-feel` scorecard. These are the "before" set.

## Step 1: Surfaces (read enhance-capacitor-ui)  [HIGH freedom]

> Load the `enhance-capacitor-ui` skill now and follow it.

Done when no `useIsMobile` answers platform or pointer, chrome visibility is
CSS-gated, and the six-cell matrix was viewed. If the app has no such hook and the bars
already switch in CSS, write "nothing to change" and go on. Add an attribute, variant or token
only with the code that uses it.

## Step 2: Plumbing (read mobile-capacitor-platform)  [LOW freedom — run exactly]

> Load the `mobile-capacitor-platform` skill now and follow its *Version discipline*
> and *Native shell plumbing* sections only.

Done when every plumbing row has its probe result and the dead-bar-config grep
returns zero hits.

## Step 3: Native feel (read enhance-mobile-native-feel)  [HIGH freedom]

> Load the `enhance-mobile-native-feel` skill now and follow it.

Run the whole fix order. Done when the re-scored card and the reduced-motion,
target-size, and back gates pass.

## Step 4: Accessibility (read audit-accessibility)  [HIGH freedom]

> Load the `audit-accessibility` skill now and follow it.

That skill reports first. Here, the request to fix the app's UI/UX approves fixing
Level A and AA findings on the screens steps 1–3 touched; list the rest in the
report with their SC. Capacitor: audit the web build at a 390×844 viewport.
Expo / RN with no web build: axe does not apply; check `accessibilityLabel`,
`accessibilityRole`, and hit areas in code, run the device probes in step 6, and
mark the axe rows `not run`.

## Step 5: Layout (read audit-responsive)  [HIGH freedom]

> Load the `audit-responsive` skill now and follow it.

Include the native cells (`844 390` and `1024 768`). That skill waits for approval
when the scope is large; here, the request to fix the app's UI/UX is that approval
for the screens steps 1–3 touched, so implement without stopping and list the rest.
Done when no screen is a stretched portrait phone in landscape or on a tablet.

## Step 6: Device QA (read mobile-emulator-test)  [LOW freedom — hand off]

> Load the `mobile-emulator-test` skill now and follow it.

Run the walk plus its *Native-feel probes* (back, font scale 2.0, reduce motion,
large screen, gesture vs 3-button nav). iOS needs a Mac with a simulator;
otherwise report iOS as `not run`, never as passed.

## Step 7: PR (read workflow-pr)  [LOW freedom — hand off]

> Load the `workflow-pr` skill now and follow it.

The PR description carries: before/after screenshots per top-level screen, the
scorecard before → after, the probe table from step 6, the skipped steps with
reasons, and whether a store build is needed (any change under `ios/`,
`android/`, `capacitor.config.*`, or `app.json` native keys needs one; JS, CSS,
and assets alone can ship over the air where the app uses OTA). Merge only if
the user asked.

---

## Report  [LOW freedom — run exactly]

```markdown
## Native UI/UX pass — <app> — <date>
**Stack:** <Capacitor n | Expo SDK n / RN n> · targetSdk <n> · **Score:** <before>/10 → <after>/10
| Step | Result | Evidence |
|---|---|---|
| 1 Surfaces | done / skipped (<reason>) | |
| 2 Plumbing | done / skipped (<reason>) | probe outputs |
| 3 Native feel | done / partly / not done (<reason>) | before/after paths |
| 4 Accessibility | n fixed · n listed | SC per finding |
| 5 Layout | done / partly / not done (<reason>) | landscape + tablet shots |
| 6 Device QA | Android <pass / fail / not run> · iOS <pass / fail / not run> | probe table |
| 7 PR | <url, or not asked for> | store build: yes / no |
**Open:** <what still fails and why>
```
