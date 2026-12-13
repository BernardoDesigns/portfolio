# Assumptions

## A1
- Choice: The landing place is worked out from the rows' layout (`offsetTop`, `offsetHeight` against the list's top), not from `getBoundingClientRect`. The rule is the SPEC's (other rows whose middle is above the pointer), and the middles are where the rows sit without their slide.
- Why: a row that has slid aside would otherwise move its own middle and change the answer as the pointer moves, so the gap could flutter. Assumes the first row sits at the list's content top (the list has no padding).
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx (`landing`)
- Verdict:

## A2
- Choice: Every new name this build adds (G1 exception, listed): in `IndexEditList.tsx` the type `Room` (not exported), three optional props on the already-exported `IndexEditRow` (`shift`, `onRoom`), the list's own state `room` and the refs `seen` and `listEl`; in `globals.css` the class `.index-new-field` and the rules `.index-edit-row` transition, `transition: none` on `[data-carried]` and its reduced-motion rule (revise pass 2 removed `instant`, `settling` and `data-instant`); in stories `RowsMakingRoom`, `MakeRoomThenCancel`, `ReleaseIntoSlot`, `ReducedMotion`. `IndexEditList`'s props are unchanged. No new component and no new export.
- Why: the list owns the slot because every row has to know it, and the rows report to it. The row's new props are optional so a row used alone still works.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx, app/globals.css, stories/IndexEditList.stories.tsx
- Verdict:

## A3
- Choice: The slot a held row makes is the held row's own `offsetHeight`, measured on each change of landing place, and every row between slides by exactly that, whatever its own height.
- Why: after the reorder those rows sit exactly that far from where they were, so they do not move again. It also makes the 71-character title's tall row work both as the held row and as a row that slides.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A4
- Choice: On release (revise pass 2) every row is FLIPped, not snapped. The list reads each row's on-screen top before the reorder (mid-slide or at rest) and, in a layout effect after it, clears any slide the DOM move dropped, reads the layout top, sets the difference inline with the transition off, forces a reflow, then clears it so the CSS transition glides to 0. A row already at rest has a difference of 0 and does not move. The let-go row does the same on its own, from where it was let go. All of it is in the same commit as the parent's reorder. The list does this only when a drag was making room; a key press moves rows at rest and they step, as before. The first pass snapped the others with `data-instant` and broke "the rows that made room do not move again" when a release came inside the 320ms slide. A release on the row's own place, and every cancel, just clear the slide and the CSS transition does the glide back.
- Why: the SPEC's riskiest slice. It needs the parent to reorder `rows` in the same event as `onMove`, which both the Storybook stand-in and `lib/edit/index-editor.tsx` (`setRows(next)` first) do. A parent that reorders late would show the rows stepping back and then reordering: not guarded.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A5
- Choice: The visible title label is the field's wrapping `<label className="index-new-field">` with the text "Case study title" above the input (grid, 0.5rem gap), and the input's `aria-label` is dropped. It takes the mono and the size the new row already sets, which is the chrome size.
- Why: the name then comes from the label, as the SPEC says, and there is no second name to keep in step.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx, app/globals.css (`.index-new-field`)
- Verdict:

## A6
- Choice: "Hidden" is a `<span className="sr-only">` in the row's `li`, after the row link and before the eye, only when the study is hidden. It uses the `sr-only` utility the list's status line already uses.
- Why: reads as the title, the year, "Hidden", then the eye, which keeps the name "Show <title>" and `aria-pressed` as they were.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A7
- Choice: The render harness cannot turn prefers-reduced-motion on for a still, so the `reduced-motion` state is a story that holds a row and whose play reads the stylesheet's `prefers-reduced-motion` rule and checks it sets `transition: none` on `.index-edit-row`. Its shot shows the held look, not the stepping. The stepping is for the hand check with Reduce motion on.
- Why: G11's exception already says the motion audit cannot film Storybook, and the harness has no reduced-motion switch for stills.
- Kind: unspecified
- Where: stories/IndexEditList.stories.tsx (`ReducedMotion`)
- Verdict:

## A8
- Choice: The `phone width` state is the `ManyRows` story (8 rows, the SPEC's many), shot at 375px like every target at its `sm` size. No story was added for it.
- Why: the harness shoots every target at sm, md and lg, so a phone width story would repeat a shot that already exists. 8 rows is the one that is long enough to show a phone's scroll.
- Kind: unspecified
- Where: .atelier/render-plan.json (target `phone-width`)
- Verdict:

## A9
- Choice: No motion baseline was made and the render plan has no `motion` blocks.
- Why: all three transitions in Motion to cover are marked "not filmable" in the SPEC (the harness motion mode does not support Storybook targets yet), and G11 carries the exception.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A10
- Choice: Story plays were run by the render harness against http://localhost:6007, not by a test runner. The repo has no `test-storybook` or Vitest browser setup; the harness marks a shot `error` when a play throws. `.atelier/plays.txt` lists each story with the result read from the manifest.
- Why: the SPEC asks for the play run to be recorded and names no runner.
- Kind: unspecified
- Where: .atelier/plays.txt
- Verdict:

## A11
- Choice: The `hold` helper in the stories waits for `document.fonts.ready` before it presses the grip.
- Why: the first run held a row before Anton loaded, the rows grew afterwards under a pointer already pressed, and the held row ended 660px off. It is a timing fault of the play, not of the component: by hand the type is loaded.
- Kind: unspecified
- Where: stories/IndexEditList.stories.tsx
- Verdict:

## A12
- Choice: Noticed and not done: pressing the grip calls `focus()`, which scrolls the page when the grip is partly off screen, while the held row's offset is counted from the press. A press on a grip that is in view (the normal case) is not affected.
- Why: it is outside the SPEC. Logged with its location.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx (`onPointerDown`)
- Verdict:

## A13
- Choice: `tests/site/editor-kit.test.ts` ("add line ... no fade and no travel") checked that the whole kit stylesheet, up to the pointer dot, holds no `transition` or `transform:`. The index rows' block sits inside that stretch and now slides its rows, so the check now stops where the index rows' block starts. The index rows' own motion is held by `tests/site/index-edit-rows.test.ts`.
- Why: the check was written for the add line and the blocks, and the new motion is in scope under the SPEC. The file is site lane (`tests/site/`).
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts
- Verdict:

## A14
- Choice: The direction's new motion is one bullet under Light and motion, placed before the Motion stack line, and the Motion stack line gains "setting the transforms of the index rows during a drag". The index row line under Editor chrome gains the label. `Light and motion` already says an index row carried is lifted on the one shadow, so that part is not repeated.
- Why: criterion 10 names the three places. The wording stays close to the criterion's.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## A15
- Choice: The `transition: none` for a carried row moved into the one `[data-carried]` rule beside its fill and shadow, because the separate `[data-carried], [data-instant]` rule went with `data-instant`. `tests/site/index-edit-rows.test.ts` now expects `transition: none;` in the carried rule and drops the `data-instant` pattern.
- Why: the test helper reads the first rule of a selector, so a second `[data-carried]` rule would hide the first.
- Kind: unspecified
- Where: app/globals.css, tests/site/index-edit-rows.test.ts
- Verdict:
