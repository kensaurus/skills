---
name: enhance-immersive-ui
description: >
  Turn a plain app into picture-led, game-like screens that stay readable and
  fast. Use when "make it immersive", "feel like a game", or "still looks
  like a web page". 3D/WebGL → enhance-web-web3d.
license: MIT
---

# Immersive, picture-led screens

**Degree of freedom: MIXED.** The world, the art and the motion
`[HIGH freedom]`; the surface list, contrast, bar height and speed checks
`[LOW freedom: run exactly]`.

For an app whose owner wants scenes, depth and motion where there are now cards
on a flat page. Choose the idea and design it as you normally would. Then run
the checks: each one is a fault that shipped, or nearly did, in real apps.

Neighbors: `enhance-mobile-native-feel`, `enhance-motion`, `design-motion`, `design-generative-art`, `enhance-web-redesign`.

## How to reason

1. Idea: one place that belongs to this product, not a generic fantasy scene
2. List: every surface, including the ones nobody demos
3. Prove: one hub page for real, before and after, then a yes
4. Extend: inner pages, then dialogs, loading and errors, then wide screens
5. Measure: old against new on a slow device

## Worked example

> **Idea (a tide-times app):** you stand on the pier; the water is at today's level.
> **List:** 14 routes, 9 dialogs, sign-in, offline, no-location.
> **Prove:** Home built for real; the owner picks it over the live page.
> **Extend:** a test fails for any route with no place set: it finds 3.
> **Measure:** slow frames 83 ms to 33 ms after the wave moved to `transform`.

## Order of work

1. List every surface from the code: routes, dialogs, sheets, sign-in, loading,
   errors, out-of-credit, settings, wide-screen layouts.
2. Build one hub page for real, in the app's own look. Put real screenshots of
   before and after on one page and stop for a yes, unless you already have it.
3. Inner pages next, then dialogs, loading and errors, then buttons and wide
   screens. A half-converted app looks worse than the old one.

## Checks

### The place

- The picture is not a strip on top of a white page. Take screenshots at the
  top, middle and end of the scroll: the place reaches from bar to bar.
- A test fails when a route has no place, or a dialog brings its own frame.
- Put all the art on one contact sheet. Neighbouring screens differ, and the
  style, palette and pixel scale match. Look at each at its smallest real size.
- Depth comes from light: the far layer is dimmer, softer and plainer than the
  near one. Flat, equally bright layers look like a sticker sheet.
- Behind text and cards the scene calms down. No face, sign or bright prop is
  cut by a panel or competes with what the person has to read or choose.
- Cover the labels of a menu or a set of choices: can you still tell them apart?

### Words on pictures

- Text stands on solid or nearly solid ground, never on the bare picture.
  Measure contrast at the worst spot, in the light and the dark theme: 4.5:1
  for body text, 3:1 for large text.
- 320 px wide, the longest language, the largest text setting: no word breaks
  in the middle, no button leaves the screen. Use minimum heights, not fixed ones.

### Room to work

- At 390x844 and 844x390 the headline and the main button are on the first
  screen, with the scene around them. No sideways scrolling at 320 px.
- Add up the fixed bars, safe areas included, at 360x640, 390x844 and 844x390.
  If they take more than a quarter of the height, shrink or hide them on scroll.
- Nothing lies on top of the thing the person came for: a photo, a game board,
  a form. Check the feedback button, hints and consent bar too.

### Motion

- List the animations that run while the screen is idle or out of sight, and
  stop them. In an Android web view, endless motion makes taps miss.
- Press a control in the middle of a page change: the press counts.
- Animate `transform` and `opacity`. A blur or a CSS variable changed on every
  frame costs the most.
- Reduced motion keeps the meaning. If a countdown is part of the game, keep the
  time and the end state and drop only the movement.
- Record a slow run in a release build and watch it. Still frames hide jumps.

### Weight

- Compare the old and the new page: transferred KB, first paint, slowest frame.
  A throttled desktop browser misses delays that a real phone shows, so say
  which device you used.
- Art comes in the size it is shown at, in a modern format, with its space
  reserved so nothing jumps.
- Money pages stay calm: no glow, crowns, spinning coins or nudges near a price.

## Self-critique before reporting

- Every surface on the list is done or named as not done
- Screenshots at three scroll positions were looked at, not only taken
- Keyboard, screen reader and system text size still work on the new screens
- Numbers are given for old and new, with the device
- No real phone used? Say so in the first lines
