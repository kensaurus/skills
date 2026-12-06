# Heuristic map and primitive match

## Step 5 — Heuristic Map  [HIGH freedom]

For each pain, name the violated heuristic. A pain that cannot be tied to
a heuristic is probably a personal taste call — defer it.

| # | Pain | NN/g # | RN failure mode | Why it violates |
|---|------|--------|-----------------|-----------------|
| 1 | Back button overlaps title | #4 Consistency | N13 (double inset) | Two inset additions produce layout inconsistency |
| 2 | Streak shown twice | #8 Minimalist | S10 (info duplication) | Redundant copies fragment attention |
| 3 | Tab bar clips FlatList | #1 Visibility | N4 (tab bar clipping) | System-status element (tab bar) hides content |
| 4 | CTA wraps at 360px | #4 Consistency, Fitts | S9 (wrapping CTA) | Hit-target shape unstable across screen widths |
| 5 | All tone cards same neutral | #1 Visibility, #6 Recognition | S15 (monochromatic) | Category signal hidden; user must read every label |

## Step 6 — Primitive Match (no inventions)  [HIGH freedom]

For each fix, match an existing primitive or token:

| # | Fix | Primitive / token | File |
|---|-----|-------------------|------|
| 1 | Remove double inset | ScreenContainer already applies insets; remove the extra `useSafeAreaInsets().top` from the child | ScreenName.tsx |
| 2 | Delete duplicate streak display | Remove the footer strip; keep the hero badge (most actionable placement) | HomeScreen.tsx |
| 3 | Add `contentContainerStyle={{ paddingBottom: tabBarHeight }}` to FlatList (`contentInset` is iOS-only) | `FlatList` prop | ScreenName.tsx |
| 4 | Abbreviate CTA label or use `numberOfLines={1}` + icon | existing `Button` primitive | ScreenName.tsx |
| 5 | Bump tile tint from `/8` to `/20` + ring | design-token constants from `@org/design-tokens` | tile component |

**If a fix would add a new primitive, stop and ask: "could this be a variant on
an existing component?" Almost always: yes.**

### 6b — Primitive-First Patch Decision

Same rule as `enhance-web-ui` — fix the wrapper, not the consumer:

```
Does the bug appear on more than one screen?
├── Yes → Walk UP the component tree. Find the first shared component
│ that hosts the bug. If ≥ 3 screens use it → fix at the primitive.
└── No → Fix at the consumer. Document: "if a 2nd screen reuses this
 pattern, move the fix to the primitive."
```

Concrete RN cues that the primitive is broken:

- `FlatList` on 3 screens all missing `contentInset` → add it to a shared `ScreenList` wrapper.
- Every `Pressable` in the codebase has `hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}`
 copy-pasted → make it the default in a `TouchablePrimitive` wrapper.
- Every screen's `Text` for metadata has `fontSize: 12, color: theme.colors.secondary` inline
 → create a `MetaText` primitive.
