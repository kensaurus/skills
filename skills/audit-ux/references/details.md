
## Contents

- Step 6: User Flow Analysis
- Step 7: Accessibility UX (Beyond WCAG Compliance)
- Step 8: HEART Metrics Assessment

### 5b. Emotional Friction Map

Walk through each core flow and note where emotions shift:

| Moment | Expected Emotion | Actual Emotion | Cause |
|--------|-----------------|----------------|-------|
| Landing | Curiosity, hope | [observed] | [what the UI communicates] |
| First input | Confidence | [observed] | [guidance quality, field clarity] |
| Waiting (loading) | Patience | [observed] | [feedback quality during wait] |
| Error | Understanding | [observed] | [error message tone, recovery path] |
| Success | Satisfaction | [observed] | [celebration quality, next action clarity] |
| Return visit | Recognition | [observed] | [remembered state, personalization] |

### 5c. Trust Signal Audit

| Signal | Present? | Quality |
|--------|----------|---------|
| Consistent branding | [y/n] | [logo, colors, voice consistent across pages] |
| Professional microcopy | [y/n] | [no typos, no placeholder text, no dev jargon] |
| Data safety indicators | [y/n] | [HTTPS badge, privacy note near sensitive inputs] |
| Social proof | [y/n] | [testimonials, user count, recognizable clients] |
| Error grace | [y/n] | [errors don't blame the user, offer help] |
| Completion feedback | [y/n] | [user knows their action succeeded and what's next] |

### 5d. Delight and Surprise Moments

Products that feel human have moments of unexpected care:

| Pattern | Example | Present? |
|---------|---------|----------|
| Contextual encouragement | "Almost there!" on step 3/4 | [y/n] |
| Smart defaults | Pre-filling from context (timezone, currency, name) | [y/n] |
| Celebrating milestones | First invoice sent, 100th customer added | [y/n] |
| Recovering gracefully | "We saved your draft" after accidental navigation | [y/n] |
| Personality in empty states | Friendly illustration + helpful copy, not just "No data" | [y/n] |
| Predictive help | Suggesting next action based on user behavior | [y/n] |

---

## Step 6: User Flow Analysis

### 6a. Core Flow Walkthrough

For each core task identified in Step 0, walk through in the browser:

```
1. Start point → Where does the user begin?
2. Steps → How many clicks/interactions to complete?
3. Friction points → Where do users get stuck or confused?
4. Success → How does the user know they succeeded?
5. Error recovery → What happens when something goes wrong?
```

### 6b. Flow Quality Criteria

| Criteria | Excellent | Poor |
|----------|-----------|------|
| Task completion | 1-3 steps for common tasks | 5+ steps, multiple page loads |
| Orientation | User always knows where they are and what's next | Lost in multi-step flow |
| Data persistence | Form data survives navigation, refresh | Data lost on back button or refresh |
| Error recovery | Inline errors, field-level, preserves input | Page-level error, form cleared |
| Success confirmation | Clear confirmation with next suggested action | No feedback, dumped to homepage |

### 6c. Edge Case Flows

Test these scenarios in browser:

- **Empty state:** First-time user with no data
- **Error state:** Network failure, validation failure, 404
- **Loading state:** Slow network, large data set
- **Boundary values:** Very long text, special characters, max items
- **Interrupted flow:** Navigate away mid-form, back button, refresh

---

## Step 7: Accessibility UX (Beyond WCAG Compliance)

This step evaluates the *experience* of accessibility, not just technical compliance.

| Aspect | What to Evaluate |
|--------|-----------------|
| Keyboard flow | Tab order follows visual flow, logical focus movement |
| Screen reader experience | Announcements make sense without visual context |
| Focus management | Focus moves to new content (modals, toasts), returns after dismissal |
| Skip navigation | Skip-to-content link for keyboard users |
| Error announcement | Errors announced to screen readers via `aria-live` or focus |
| Touch targets | ≥44px on mobile, sufficient spacing between targets |
| Motion sensitivity | Animations respect `prefers-reduced-motion` |

**Verify via browser:**

```bash
PW="npx --yes @playwright/cli@0.1.25"
$PW -s=ux-audit open --headed "<app-url>/<page>"   # once; later pages: goto
$PW -s=ux-audit snapshot            # check tab order
$PW -s=ux-audit press Tab           # step through interactive elements
$PW -s=ux-audit snapshot            # verify focus indicator visible
```

---

## Step 8: HEART Metrics Assessment

Only when the product has usage data for this page. Without data, skip this step:
a guessed score adds nothing.

Rate each dimension qualitatively based on audit findings.

| Dimension | What It Measures | Audit Proxy |
|-----------|-----------------|-------------|
| **Happiness** | User satisfaction, trust, confidence | Tone of microcopy, error handling grace, visual polish |
| **Engagement** | Depth of interaction, feature discovery | Progressive disclosure, clear navigation, feature visibility |
| **Adoption** | New user onboarding success | Onboarding flow quality, empty states, first-run guidance |
| **Retention** | Reasons users would return | Task completion satisfaction, notification value, habit loops |
| **Task Success** | Core task completion rate and efficiency | Steps to complete, error recovery, flow friction |
