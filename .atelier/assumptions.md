# Assumptions

## A1
- Choice: New component PageMenu: the menu under the bar's Page button and, swapped in its place, the delete question. Taken from the parked code on wip/editor-kit-a3 and fitted to the bar as it is now: its root carries the bar's generic slot class editor-layer (position) beside editor-surface and its own editor-menu (column layout, items, divider, question). FloatingBar.tsx is unchanged.
- Why: The SPEC asks for it; no manifest exists (G1 exception in the SPEC) and nothing in the system covers it.
- Kind: invented-component
- Where: components/editor/PageMenu.tsx, app/globals.css
- Verdict: right

## A2
- Choice: New class editor-menu, with rules for its items (left aligned, 0.75rem side padding), its 1px divider (--ground, 0.25rem above and below, 0.75rem in from each side) and the question (editor-menu p). The items reuse editor-btn. Every color is --fg or --ground.
- Why: G1 exception, no manifest; the sketch draws the four items, a divider, then Delete and Exit.
- Kind: invented-component
- Where: app/globals.css
- Verdict: right

## A3
- Choice: Menu items are buttons with tabIndex -1, so the open menu is one Tab stop and not a row of them: focus enters on the first item (or on Delete, coming back from the question), Up, Down, Home and End move it, and Tab or Shift+Tab calls onClose and lets focus move on. The parent closes the menu, focus returns to the Page button, and the browser's Tab then moves from there.
- Why: The Critic's first pass on A2 (finding 3); the menu role promises this. Criterion 23 and the SPEC's Goal list.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict: right

## A4
- Choice: In the delete question Tab and Shift+Tab cycle between "Keep it" and "Delete case study" (trapTab) and never leave the question. Esc still goes back to the menu.
- Why: A question waiting for an answer keeps focus; the alertdialog role promises it. The SPEC's Goal list.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx, components/editor/keys.ts
- Verdict: right

## A5
- Choice: The question has the menu items' side padding (0.75rem) and a 1rem gap under its words, above the two buttons (padding 0.75rem 0.75rem 1rem on the paragraph). The buttons keep the items' 0.75rem side padding, so the text lines up.
- Why: The SPEC's Goal list; the Critic's first pass on A2.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A6
- Choice: The menu knows three views: menu, confirm and returned (the menu again after the question, with focus on Delete case study… and not on the first item). startConfirming opens it on the question, for the story and the 71-character title.
- Why: Criterion 24: "Keep it" or Esc returns with focus on Delete case study….
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict: right

## A7
- Choice: Esc inside the open menu calls onClose and stops there. Esc with focus elsewhere in the bar goes through the bar's own routing (onAction("page")), which the parent treats as the Page press. Esc in the question goes back to the menu and does not call onClose. The menu takes focus back to whatever had it before it opened (useReturnFocus, A1's).
- Why: Criterion 7: Esc closes the top layer only, and focus returns to the opener.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict: right

## A8
- Choice: arrowFocus and trapTab are two new helpers in keys.ts, beside A1's onEscape and useReturnFocus, which are untouched. arrowFocus takes a selector and moves between the matching items; trapTab takes a selector (default button) and cycles inside the handler's element.
- Why: Criterion 23; the SPEC names the arrow-key helper.
- Kind: invented-component
- Where: components/editor/keys.ts
- Verdict: right

## A9
- Choice: Story states for the menu piece: default is the bar at rest with the menu closed (the stateful story the walk starts on, Page opens the menu); page menu open, hover (the second item, under a real pointer from the harness), focus (an arrow key moves the keyboard ring onto it), active (Delete case study… held down: a real pointer on it from the harness, and the play presses it without letting go, so nothing fires), delete confirm and longest string (the 71-character title in the question, under the Not saved bar). Changed in pass 2: active was the menu back after Keep it, which repeated focus. Active is the held item, and its shot looks the same as Hover: the two colors traded, with the focus ring on it. No separate pressed look exists in the bar or the menu (no :active rule), and I invented none: whether a press should look different is the owner's design decision. The harness cannot hold a real button. Plays without a shot of their own: OpenFromBar, Keyboard, EscapeClosesMenu, TabClosesMenu, DeleteQuestionTab, DeleteFlow.
- Why: The SPEC's States to cover has no definition of active for a menu; a pressed item has no style of its own.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx
- Verdict: right

## A10
- Choice: The stateful story's item and delete callbacks only close the menu: they stand in for a parent that would act on them. The title in it is the sample case study's (stories/fixtures.ts, sampleHeader.title); the other stories use "Atlas" and the 71-character stress title.
- Why: Nothing real to duplicate or delete in Storybook; the fixture source is the SPEC's.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx
- Verdict: right

## A11
- Choice: Corrected in pass 2 (it said the bar's one scrollIntoView was untouched and awaited a ruling). The owner ruled on A2 and the call was removed there, so after the merge no script in the bar or the kit sets or asks for a scroll position. This PR adds none and does not touch FloatingBar.tsx. At 375 Page may rest past the strip's edge; a person reaches it by scrolling the strip or by Tab (the browser's focus scroll and the CSS snap).
- Why: The owner's rule on A2: script never sets a scroll position. Finding 5 of the critique (F55).
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A12
- Choice: Corrected in pass 2 (it said the palette places agree with the build; they did not). docs/direction.md gains one place on each palette line and nothing else: Poured grey "a bar or menu control's fill under the pointer", and on the Ink line "type on Publish's fill and on a bar or menu control's fill under the pointer". Pass 3 adds two more words for the focus ring: Poured grey "the focus ring on the editor bar and its page menu" (was "the focus ring on the editor bar") and Ink "the focus ring on a bar or menu control that sits on Poured grey" (was "a bar control"). I read both lines against everything the menu and the question draw (Ink fill, Poured grey outline and divider, Poured grey type on Ink, the traded fill and its Ink type under the pointer, the ring in each of its two colors); nothing else was missing. The Editor chrome line "On the bar the focus ring is Poured grey..." still says "On the bar" and is not a palette line, so I left it for the owner. The menu's page-menu sentence and the other Editor chrome lines are unchanged.
- Why: A hovered item trades the two colors, as the bar's controls already do on main and as the Editor chrome line asks; the palette had no place for it. Critique finding 1; the SPEC allows direction.md edits where the build and the direction disagree.
- Kind: unspecified
- Where: docs/direction.md
- Verdict: right

## A13
- Choice: Keyboard tests for the menu now render the real PageMenu in a DOM (happy-dom, set by a docblock at the top of tests/site/editor-kit.test.ts, so the whole file runs in it) with a Page button standing in for the bar's, and dispatch key events on the focused element. They replace two source-text regex checks. A shared Vitest environment change for one file, no config edit and no new dependency (happy-dom is already in package.json).
- Why: Critique finding 2. A browser's own Tab move, scroll and paint are not simulated, so those stay a hand check.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts
- Verdict: right

## A14
- Choice: The open-state stories (page menu open, hover, focus, active, delete confirm, longest string) now mount the bar at rest and reach the menu as a person does at a narrow width: wait for fonts and a steady strip width, focus Page (the browser's own focus scroll and the CSS snap bring it into view), assert it is whole in its strip, press Enter. Set-up only: the play waits for the strip to settle, because pressing in the first 250ms, before the fonts have re-measured the bar, left the strip resting on Redo. No script scroll in the component or the kit, and the plays set no scroll position. The question stories open on the question through a startConfirming prop passed by the story's host.
- Why: Critique finding 3; the sm shots should show Page in view with the menu under it.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx
- Verdict: right

## A15
- Choice: At 375 the menu hangs from the bar's right edge, under the chevron and the status, and not under the Page button, which sits at the strip's left. That is the bar's own editor-layer slot (right: 0 on the bar wrapper), already on main from A2. I did not change it: the menu stays inside the viewport and under the bar in both themes. If the owner wants it under Page at narrow widths, the fix is in the bar's slot (its anchor), not in the menu.
- Why: The owner rules on the bar's slot; this PR does not touch FloatingBar.tsx or the slot's rules.
- Kind: unspecified
- Where: app/globals.css (.editor-layer), components/editor/FloatingBar.tsx
- Verdict: right

## A16
- Choice: Pass 3 tests: the older arrow-key block that drove arrowFocus and trapTab with stand-in objects and a stubbed document is removed; the real-DOM block proves the same moves, and the two cases only the old block held (other keys left alone) moved into it, now also with Enter and Space left to the browser (happy-dom does not turn a key into a button press, so the key is checked to be free, not to fire). A new DOM test mounts the real FloatingBar with the real PageMenu as its child (ResizeObserver stubbed as a no-op, which happy-dom lacks) and proves Esc routing: the menu first, from the menu and from a bar control, and the bar's exit only when nothing is open.
- Why: Critique findings 2 and the owner's list of behaviours without a run.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts
- Verdict: right
