# Assumptions

## A1
- Choice: New component PageMenu: the menu under the bar's Page button and, swapped in its place, the delete question. Taken from the parked code on wip/editor-kit-a3 and fitted to the bar as it is now: its root carries the bar's generic slot class editor-layer (position) beside editor-surface and its own editor-menu (column layout, items, divider, question). FloatingBar.tsx is unchanged.
- Why: The SPEC asks for it; no manifest exists (G1 exception in the SPEC) and nothing in the system covers it.
- Kind: invented-component
- Where: components/editor/PageMenu.tsx, app/globals.css
- Verdict:

## A2
- Choice: New class editor-menu, with rules for its items (left aligned, 0.75rem side padding), its 1px divider (--ground, 0.25rem above and below, 0.75rem in from each side) and the question (editor-menu p). The items reuse editor-btn. Every color is --fg or --ground.
- Why: G1 exception, no manifest; the sketch draws the four items, a divider, then Delete and Exit.
- Kind: invented-component
- Where: app/globals.css
- Verdict:

## A3
- Choice: Menu items are buttons with tabIndex -1, so the open menu is one Tab stop and not a row of them: focus enters on the first item (or on Delete, coming back from the question), Up, Down, Home and End move it, and Tab or Shift+Tab calls onClose and lets focus move on. The parent closes the menu, focus returns to the Page button, and the browser's Tab then moves from there.
- Why: The Critic's first pass on A2 (finding 3); the menu role promises this. Criterion 23 and the SPEC's Goal list.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A4
- Choice: In the delete question Tab and Shift+Tab cycle between "Keep it" and "Delete case study" (trapTab) and never leave the question. Esc still goes back to the menu.
- Why: A question waiting for an answer keeps focus; the alertdialog role promises it. The SPEC's Goal list.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx, components/editor/keys.ts
- Verdict:

## A5
- Choice: The question has the menu items' side padding (0.75rem) and a 1rem gap under its words, above the two buttons (padding 0.75rem 0.75rem 1rem on the paragraph). The buttons keep the items' 0.75rem side padding, so the text lines up.
- Why: The SPEC's Goal list; the Critic's first pass on A2.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A6
- Choice: The menu knows three views: menu, confirm and returned (the menu again after the question, with focus on Delete case study… and not on the first item). startConfirming opens it on the question, for the story and the 71-character title.
- Why: Criterion 24: "Keep it" or Esc returns with focus on Delete case study….
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A7
- Choice: Esc inside the open menu calls onClose and stops there. Esc with focus elsewhere in the bar goes through the bar's own routing (onAction("page")), which the parent treats as the Page press. Esc in the question goes back to the menu and does not call onClose. The menu takes focus back to whatever had it before it opened (useReturnFocus, A1's).
- Why: Criterion 7: Esc closes the top layer only, and focus returns to the opener.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A8
- Choice: arrowFocus and trapTab are two new helpers in keys.ts, beside A1's onEscape and useReturnFocus, which are untouched. arrowFocus takes a selector and moves between the matching items; trapTab takes a selector (default button) and cycles inside the handler's element.
- Why: Criterion 23; the SPEC names the arrow-key helper.
- Kind: invented-component
- Where: components/editor/keys.ts
- Verdict:

## A9
- Choice: Story states for the menu piece: default is the bar at rest with the menu closed (the stateful story the walk starts on, Page opens the menu); page menu open, hover (the second item), focus (an arrow key moves the keyboard ring onto it), active (the item just pressed: Delete case study…, Keep it, and the menu is back with Delete focused), delete confirm and longest string (the 71-character title in the question, under the Not saved bar). Plays without a shot of their own: OpenFromBar, Keyboard, EscapeClosesMenu, TabClosesMenu, DeleteQuestionTab, DeleteFlow.
- Why: The SPEC's States to cover has no definition of active for a menu; a pressed item has no style of its own.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx
- Verdict:

## A10
- Choice: The stateful story's item and delete callbacks only close the menu: they stand in for a parent that would act on them. The title in it is the sample case study's (stories/fixtures.ts, sampleHeader.title); the other stories use "Atlas" and the 71-character stress title.
- Why: Nothing real to duplicate or delete in Storybook; the fixture source is the SPEC's.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx
- Verdict:

## A11
- Choice: The bar's one scrollIntoView for the Page button when its layer opens is untouched, and no scroll call was added. Not ruled on by the owner (A30 of A2).
- Why: The owner's rule on A2: script never sets a scroll position, and that one call stays until he rules.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A12
- Choice: docs/direction.md is unchanged: its line "The page menu hangs under the bar in the same Ink fill and outline, and asks in words before it deletes anything" and its palette places for the menu agree with the build.
- Why: The SPEC says change it only where they disagree.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:
