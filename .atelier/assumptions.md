# Assumptions

## A1
- Choice: New component `DropStrip` (`components/editor/DropStrip.tsx`), classes `.editor-strip` (root) and, inside it, an `aria-hidden` span for the visible label plus a `p.sr-only[role=status]` for the said label. No new token: it uses `--fg`, `--color-seam`, `--rule-divider`, `--font-mono`.
- Why: the SPEC asks for a kit element the parent places; no existing component draws a drop strip (manifest checked).
- Kind: invented-component
- Where: components/editor/DropStrip.tsx, app/globals.css (`.editor-strip`)
- Verdict:

## A2
- Choice: The strip's dashed edge is a `border` (box-sizing border-box), not an `outline` with a negative offset. Same look, and the box is exactly the box the parent passed, so no pixel can fall outside it.
- Why: SPEC criterion 4 says "outline"; a border in a border-box is the surest way to meet criterion 6 and it keeps the editor-kit outline test's allow-list untouched.
- Kind: unspecified
- Where: app/globals.css (`.editor-strip`)
- Verdict:

## A3
- Choice: `.case-study [data-puck-dropzone]` gets `position: relative`, so the strip's `top` and `left` are pixels from the drop zone's top left as the SPEC says.
- Why: the zone was not positioned, so an absolute strip would measure from some ancestor. The zone's children that are positioned (`.editor-block`) are unaffected.
- Kind: unspecified
- Where: app/globals.css (`.case-study [data-puck-dropzone]`)
- Verdict:

## A4
- Choice: The strip is `display: none` under 768 and `display: block` from 768 (a `@media (min-width: 768px)` rule), so "none is drawn at 375" holds even if a parent places one.
- Why: SPEC says no strip is drawn at 375 and gives the kit no other way to know.
- Kind: unspecified
- Where: app/globals.css (`.editor-strip`)
- Verdict:

## A5
- Choice: Strip label type is JetBrains Mono 12px, 14px from 1024, weight 400, line-height 1.2, 4px 8px padding; the label wraps inside the strip and the strip clips (`overflow: hidden`) so nothing leaves its box.
- Why: "the chrome mono" in the SPEC; sizes copied from the bar's rule in direction.md. Padding is my own pick. In a 2-column strip at 768 the longest label wraps to two lines.
- Kind: unspecified
- Where: app/globals.css (`.editor-strip`)
- Verdict:

## A6
- Choice: New selector for the pair hover: `[data-edit-canvas] [data-puck-dropzone] > [data-start] > .editor-block[data-edit-hover]` only sets `--hover-inset: calc(var(--rule-divider) * -1)`, reusing the existing variable (as the header wall rule does). "Placed" means the drop zone child carries `data-start`, which the cms sets only when the block has a placement.
- Why: SPEC criterion 7; the edit-hover attribute lands on `.editor-block` (lib/puck/chrome.tsx), whose parent is the zone child.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A7
- Choice: New selector for the carry: `[data-edit-canvas]:has([data-carried]) [data-edit-hover]:not([data-carried])` sets `--hover-edge: transparent`, rather than `outline: none`.
- Why: SPEC criterion 8. A variable override keeps every `outline` rule in the stylesheet on the editor-kit test's allow-list. The carried block itself keeps its own hover look (criterion 9: carried look unchanged). In the real cms the pointer is captured by the handle, so the cms already marks nothing while carried; this is the guard.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A8
- Choice: `onDrag` is typed `(y: number, x: number) => void` and `lib/puck/frames.tsx`'s one-argument callback still typechecks unchanged (tsc is clean). `onShift` is a prop on every frame (fixed ones included, where it never fires since a fixed block has no handle).
- Why: criteria 1 and 3.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A9
- Choice: When Left or Right is pressed on the handle at the grid's edge (block starts on 1 going left, or ends on 12 going right), the kit still calls `onShift` once but does not arm the columns status line (`stepped`), so nothing is said. In the middle of the grid the line is armed on the press and says the new columns after the parent writes them.
- Why: criterion 3 says "nothing when the block is already at the edge" while the cms (not the kit) decides the step. Reading the edge from the measured seams is the only way the line stays empty on a first press at the edge.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx (`shift`)
- Verdict:

## A10
- Choice: Stories: the strip and hover states live in `stories/CanvasGrid.stories.tsx` (cms-markup stand-in) with new `strip` and `hover` props on its `Canvas`; the stand-in `onShift` moves the start by 1, keeps the span, and does nothing at the edge. Strip boxes are computed from the zone's width (12 columns) and a neighbour's box, never from drop rules. `data-edit-canvas` is set on the story's stage only when `hover` is set, because the pointer-dot cursor rules hide the cursor under it.
- Why: SPEC says stories show the strip at fixed boxes and none runs the drop rules.
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx
- Verdict:

## A11
- Choice: Fixture `stripLabels` added to `stories/fixtures.ts`: "Columns 7 to 12", "Columns 4 to 9" and the SPEC's longest, "Columns 10 to 12 of 12". The SPEC names that longest label "in a 2-column strip", so the longest-string story puts it in a 2-column strip (11 to 12) although the words say 3 columns: a fixed stand-in, not a drop result.
- Why: Data to cover names the label and `stories/fixtures.ts` as the source.
- Kind: unspecified
- Where: stories/fixtures.ts, stories/CanvasGrid.stories.tsx (`LongestStripLabel`)
- Verdict:

## A12
- Choice: State to story mapping: default, focus, pair-after-the-drop-with-one-selected reuse the existing Canvas grid stories `Default`, `Focus`, `PairWithOneSelected`. New stories: `StripBesideBlock`, `StripInItsOwnRow`, `DragAtThePageFloor`, `HoverInAPair`, `LongestStripLabel` (the "longest string" state). `HoverWithNoPlacement`, `HoverWhileCarried`, `ShiftedByKey`, `ShiftAtTheEdge`, `TextToMove` are plays only. The strip at 375 is a branch in the strip stories' play (display none); the cancelled drag is the existing `DragCancelled` play in `BlockFrame.stories.tsx`, now on two arguments.
- Why: SPEC lists two plays-only cases and the states to render.
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx, stories/BlockFrame.stories.tsx
- Verdict:

## A13
- Choice: The walk story `TextToMove` has a text block on columns 4 to 9 at the very top of the page and a full-width picture under it, nothing selected. No done-when line, as the SPEC says.
- Why: the last walk never selected a block; the text is the first thing in the page and takes a large share of the first screen.
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx, .atelier/walk-plan.json
- Verdict:

## A14
- Choice: The old DOM tests in `tests/site/editor-kit.test.ts` that asserted `onDrag` calls with one number now assert two (`[0, 0]` for a cancel, `[40, 40]`, `[-30, -30]` on moves), because the SPEC changes the call to two arguments. New `tests/site/drop-strip.test.ts` holds the style and direction.md checks.
- Why: criteria 1, 2, 4, 7, 8 and 10.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts, tests/site/drop-strip.test.ts
- Verdict:

## A15
- Choice: direction.md: the Ink palette line gains "the drop strip's fill at 9 percent opacity and its dashed 1px outline" and "(4px outside its edge, or 1px inside it when the block is placed in a pair)" on the hover outline; the editor chrome section gains one bullet about the strip and the carry. The Poured grey line is untouched (the strip trades in dark by the palette's own rule).
- Why: criterion 10.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## Noticed and not done
- The selected frame in a pair keeps its handle outside the block's left edge (as the SPEC says, listed under "Rulings needed" in the PR body). Not changed.
- Under 768 a hovered placed block still takes the 1px inset (the rule keys on `data-start`, which is present at any width). Harmless: the blocks stack there. Location: app/globals.css, hover rule.
