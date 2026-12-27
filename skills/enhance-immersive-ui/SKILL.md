---
name: enhance-immersive-ui
description: >
  Turn a plain app into picture-led, game-like screens that stay readable and
  fast. Use when "make it immersive", "feel like a game", or "still looks
  like a web page". 3D/WebGL → enhance-web-web3d. Native feel →
  enhance-mobile-native-feel.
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

1. Read the brand rules, decision records and feature switches first. List
   what they forbid and name any rule you change: the app's written rules win
   over these checks. If the screen the owner names is switched off, say so
   before designing.
2. List every surface a person can reach today: routes, dialogs, sheets,
   sign-in, loading, errors, out-of-credit, settings, wide-screen layouts. An
   app that already has places: find its map of routes to places and its
   shared pieces, then list the surfaces that bypass them (each error, loading
   and dialog file, each early return in a page, each user of the old page
   shell).
3. Build one hub page for real, in the app's own look. Put real screenshots of
   before and after on one page and stop for a yes, unless you already have it.
4. Inner pages next, then dialogs, loading and errors, then buttons and wide
   screens. A half-converted app looks worse than the old one. Too big to
   finish: convert whole hubs (page, loading, error, dialogs) one at a time
   and name the rest.

No browser or phone: do the half of each check that code can answer (colour
pairs, height sums, loops and what stops them, a guard on each animation),
print which art lies under each text box, and list the rest as not checked.
Draw the layers only if a tool for it is at hand, and call a drawing a drawing.

## Checks

### The place

- The picture is not a strip on top of a white page. Take screenshots at the
  top, middle and end of the scroll: the place reaches from bar to bar, calmer where words sit. On one
  long page it fills the first screen and its ground becomes the background of
  the next section.
- Where the art comes from, in this order: the app's own art, shapes drawn in
  code from its logo and colours, a generator if there is one. Name the source.
  No stand-in photo of another place.
- A canvas or panel that is already there may have a solid background that
  covers the scene. Look for it.
- Where the screen has a choice, it changes the scene, and the change tells
  the person something true.
- The place shown while a page loads is the place the page stands in.
- Once several screens are converted, a test fails when a route has no place
  or a dialog brings its own frame.
- Put all the art on one contact sheet. Neighbouring screens differ, and the
  style, palette and pixel scale match. Look at each at its smallest real size.
- Depth comes from light: the far layer is plainer, softer and nearer to the
  colour of the sky than the near one. Flat, equally bright layers look like a
  sticker sheet. Where the app's rules allow no gradients or shadows, use line
  weight and scale.
- Behind text and cards the scene calms down. No face, sign or bright prop is
  cut by a panel or competes with what the person has to read or choose.
- Cover the labels of a menu or a set of choices: can you still tell them apart?

### Words on pictures

- Text stands on solid or nearly solid ground, never on the bare picture. A
  picture whose every colour passes against the text counts as solid.
  Measure contrast at the worst spot, in the light and the dark theme: 4.5:1
  for body text, 3:1 for large text, focus rings and icons. Measure again
  after you move a layer. Behind a moving picture, or one you cannot see,
  assume the worst colour.
- Reading wins over the scene: move the words off the picture before you
  darken the picture.
- Body text is 16 px or more and no label is under 12 px or widely spaced.
  What people press is 44 px or more.
- 320 px wide, the longest language, the largest text setting: no word breaks
  in the middle, no button leaves the screen. Use minimum heights, not fixed ones.

### Room to work

- At 390x844 and 844x390 the headline and the main button are on the first
  screen, with the scene around them. No sideways scrolling at 320 px.
- Add up the fixed bars and floating buttons, safe areas included, at 360x640, 390x844 and 844x390.
  If they take more than a quarter of the height, shrink or hide them on scroll.
- Nothing lies on top of the thing the person came for: a photo, a game board,
  a form. Check the feedback button, hints and consent bar too.

### Motion

- List the animations that run while the screen is idle or out of sight, and
  stop them: search styles and components for `infinite`, `repeat: Infinity`
  and `animate-`. In an Android web view, endless motion makes taps miss and
  can use up layer memory.
- Press a control in the middle of a page change: the press counts.
- Animate `transform` and `opacity` for motion that ends. A blur or a CSS
  variable changed on every frame costs the most. An endless loop in an
  Android web view is stepped as a sprite or stopped, not moved by `transform`.
- A setting in CSS does not stop an animation library. Check each one for its
  own reduced-motion switch.
- A press that starts sound says so on the button.
- Reduced motion keeps the meaning. If a countdown is part of the game, keep the
  time and the end state and drop only the movement.
- Record a slow run in a release build and step through its frames, or read
  the trace. Single screenshots hide jumps.

### Weight

- Compare the old and the new page: transferred KB, first paint, slowest frame.
  A throttled desktop browser misses delays that a real phone shows, so say
  which device you used.
- Art comes in the size it is shown at, in a modern format, with its space
  reserved so nothing jumps.
- Money and legal pages stay calm: no glow, crowns, spinning coins or nudges
  near a price. Name the pages you left plain on purpose.

## Self-critique before reporting

- Every surface on the list is done or named as not done
- Screenshots at three scroll positions were looked at, not only taken
- Keyboard, screen reader and system text size still work on the new screens
- Numbers are given for old and new, with the device
- No real phone used? Say so in the first lines
