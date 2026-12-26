---
name: enhance-self-explaining-ui
description: >
  Make a whole app explain itself: menu in the order of the person's job,
  plain page names, a purpose line per page, an answer from every button. Use
  when "I don't know what this page is" or "confusing app".
license: MIT
---

# Make an app explain itself

**Degree of freedom: MIXED.** Design and wording `[HIGH freedom]`; the list of
pages, the honesty rules and the newcomer test `[LOW freedom: run exactly]`.

For an app that works but leaves people asking "what is this page, and what do
I do here?". It covers the whole app: the menu, the page names, the top of each
page, and what happens after a press. Design it the way you normally would,
then hold the result against the checks below. They come from faults that
looked finished to the agent that made them.

Fix by default. For a review only, stop after the page list and findings.

Neighbors: `audit-ux-journeys`, `enhance-web-ux`, `enhance-ux-laws`, `enhance-onboarding`, `audit-ui-states`.

## How to reason

1. Job: what does the person come to get done, in their words, from first step to last?
2. List: every page, tab, dialog and empty state, with the one question each answers
3. Diagnose: run the newcomer test on the app as it is; its misses lead the fix list
4. Fix: shared menu, page header and button parts first, then the pages
5. Prove: the newcomer test, before and after

## Worked example

> **Job (a clinic booking app):** open the diary, book people in, see them, bill them.
> **List:** 19 pages; the menu says "Slots", "Encounters", "Ledger".
> **Diagnose:** nobody at the desk says "Encounters"; 6 of 10 newcomer tasks fail.
> **Fix:** four menu groups in that order; "Encounters" becomes "Today's visits".
> **Prove:** 9 of 10; the miss, "refund", gets its own entry.

## Before you change anything

- Run the newcomer test below on the app as it is. In our trial, agents that
  skipped it wrote good page notes and missed what the newcomers named at once:
  numbers that disagree, locked buttons nobody had mentioned, a page for programmers.
- List every route from the code, not from the menu: detail pages, settings,
  sign-in, dialogs and out-of-credit screens are what gets left behind. Inside
  each route, list every step and every ending of a long action.
- Read the app's recorded decisions on the menu, names and help text first,
  and the tests that pin a menu's size or names. They win over these checks:
  a recorded name stays and its purpose line carries the meaning. A clash
  goes to the owner as a finding.
- Count what is drawn, not what is written. Follow one purpose line from its
  page to the shared header: an explanation may sit in the code and never
  reach the screen. Search the text files for purpose lines nothing shows.
- More than about 25 pages: list them all in one table, fix the shared parts,
  then the one menu group whose names are hardest to tell apart. Report the
  rest as "listed, not looked at".
- No menu, only a row of screens: test their order. Two menus (tabs and a
  bottom bar, phone and desktop): the same names in both, and every entry
  works from every page.
- Write the job as 3 to 6 steps. If two kinds of people use the app, write both.
- Shared navigation is what everybody has learned. Build one real page and the
  menu with the app's own parts and data, show before and after, and get a yes
  before rolling it out, unless the request already gives that yes.
- Say what gets worse: a page that is one click further, a longer menu.

## Checks

### Menu and names

- The order follows the job, not the code or the date a feature was added.
- Each name is a thing the person gets or does. A specific verb helps in a list
  of tasks. Vague ones ("Explore", "Manage") and "I want to…" do not
  ([NN/g](https://www.nngroup.com/articles/3-ia-mistakes/)).
- Cover the icons, then the group titles: can you still pick the right one?
- No two entries could both be the answer to the same question.
- A renamed page still opens at its old address with its parameters, and search
  finds it by its old name. Search the docs, emails and help texts for the old name.
- The page title, the menu entry and the browser tab say the same thing
  (unless the entry opens a tab inside that page), and
  each language's names mean the same: a translation can give one page two
  names. Compare the language files, and give the newcomer a second language.
- A phone app with tabs: for each page without a tab, name the tab that leads
  to it and count the presses.
- Each page has its own address, so Back and a sent link work. A page that is
  only a state inside another page is a finding.
- Words that sound alike (approval, acceptance, application) are told apart
  where they first meet, or one of them goes.
- A page in developer words (keys, types, table names) is rewritten for the
  person, or leaves the main menu.

### Top of each page

- One or two plain sentences: what this page is for, and when to come here.
  Where it helps, how things stand now, from real data.
- It names the next step. One filled button per view or pane; the others are
  quieter. No page header: the line goes at the top of the first thing a phone
  shows.
- One line may stay. A longer note can be hidden and brought back. No automatic tour laid over the page
  (one the person starts → `enhance-onboarding`):
  people skip those and forget them
  ([NN/g](https://www.nngroup.com/articles/onboarding-tutorials/)).
- Leave out what the page already shows. A note that repeats the title is noise.
- Something the person must bring (a key, a payment, an account elsewhere): the
  first page that mentions it says where to get it, what it costs, and links there.
- One note per page. Merge it with a banner that is already there. On a phone
  and at 1440x900 the first real record or control stays on the first screen.
- What this person cannot do here, and how to get it, is said on the first page,
  not after they press a locked button. The one exception is a purchase the
  store rules forbid in this build: that button is hidden.
- A page opened from a link someone sent says whose it is, and offers only what
  that visitor may do.

### After a press

- Something changes at the place of the press within 0.1 s. Past 1 s it says
  what is running; past 10 s it shows progress and a way to leave or stop
  ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)).
  The full list of waiting and failing states is in `audit-ui-states`.
- It ends in a result the person can see: the saved thing, a count, a link to it.
- Three endings, three texts: done, refused with the reason, and no answer.
  "No answer" says what is not known and where to look. It never says "failed"
  when nobody reported a failure. If the press may have cost money, it says so
  and how to check before trying again.
- Pressing twice does not do it twice.
- In a row of steps, Next and Back name where they lead, and a refusal names
  the fields that are still empty.
- A hint names the gesture the control takes: tap, hold or swipe. The text
  after a press says what happened, not the name of the key.
- After a failure the strongest button fits the cause: the same input again,
  new input, or wait.
- "Saved" is true only if the value shows up somewhere. Find that place in the code.
- Show the effect on the person's own content where you can, before they commit.

### Honest states

- A number appears only when it was counted. A failed read is never 0, and
  unknown is never green.
- Write down every count on every first screen. The same thing has the same
  number everywhere, or the label says why not (period, filter, tax). A number
  that counts up for more than a second shows wrong values, so show the final one.
- Each status and each way to finish has its own meaning in words on the page:
  what is the difference between checked, done, sent and put away?
- What a newcomer looks for and the app does not have (yesterday's work, undo,
  starting over) goes to the owner as a list. Do not hide it behind a label.
  Search the code first: a reset or undo that nothing calls is a fix to make,
  not a question for the owner.
- One function decides a status. Two places that work it out themselves will
  disagree on screen one day. A later press does not undo an earlier status.
- Empty, loading, not allowed and broken look different, and each has a next step.

## The newcomer test

Run it before the first change and again after the last, with the same tasks:

1. Write 8 to 12 tasks in the person's words, without using any menu word.
   Write the right answer beside each one before you send them.
2. Give a fresh agent only the menu text and one screenshot per page, and per
   wait, error and limit state: no repo and no history. If you cannot start
   one, ask someone who has not seen the app. Do not take the test yourself.
3. No current screenshot? Copy each screen's words in order from the code that
   draws it, not from the strings file: icon-only buttons, hints and the
   labels shown after a press included, the filled button marked. Check the
   copy before you send it, and say that layout was not tested.
4. For each task ask where they would click first, why, and whether they are
   sure or guessing. For each screen ask what it is for and what they would
   do next.
5. Report right first choices and how many of them were sure, out of the
   total. A right guess is a miss to fix.
6. Use a new agent for each run: one that saw "before" is no longer new. No
   agent and no person available? Write "not run" and why, give no score, and
   walk each press in the code to its ending instead.

This stands in for real people. Report it as that, never as user research.

## Self-critique before reporting

- Every page from the code is either changed or named as left alone, with the reason
- Looked at 375 and 1440 px (phone app: smallest phone, largest text setting),
  in the longest language the app ships. Not looked at? Say so.
- Slow and failed answers were forced, not imagined
- Old addresses and links into the app were opened, and old names searched
- The report gives the test score before and after, and what got worse

## Sources

NN/g pages above, and W3C [Making Content Usable for People with Cognitive and
Learning Disabilities](https://www.w3.org/TR/coga-usable/) for purpose, steps,
feedback and going back. Read 2026-12-27.
