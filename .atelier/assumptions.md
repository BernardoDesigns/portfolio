# Assumptions

## A1
- Choice: New component FloatingBar. keys.ts is unchanged from A1. PageMenu and the arrow-key helpers moved to A3 (parked on wip/editor-kit-a3).
- Why: The SPEC asks for it; no manifest exists (G1 exception in the SPEC) and nothing in the system covers it.
- Kind: invented-component
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A2
- Choice: Nine new glyphs on the 24px grid at 1.5px stroke: PhoneGlyph, TabletGlyph, DesktopGlyph, UndoGlyph, RedoGlyph, UpGlyph, DownGlyph, CaretGlyph, ItalicGlyph. ErrorGlyph is A1's, reused.
- Why: The bar needs them and icons.tsx had none of these.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict: right

## A3
- Choice: New classes after A1's blocks, under the editor- prefix: editor-bar-wrap, editor-surface, editor-bar, editor-track, editor-group, editor-pinned, editor-scroll, editor-save, editor-layer (the slot under the bar; the menu's own classes move to A3). The bar's controls reuse A1's editor-btn and editor-fill with descendant overrides under editor-surface.
- Why: G1 exception, no manifest; every color is --fg or --ground.
- Kind: invented-component
- Where: app/globals.css
- Verdict: right

## A4
- Choice: The italic mark is a slanted I glyph (ItalicGlyph), labelled "Italic", not an upright letter.
- Why: Agreed with the owner on the first Builder pass; C57 bars italic type.
- Kind: unspecified
- Where: components/icons.tsx, components/editor/FloatingBar.tsx
- Verdict: right

## A5
- Choice: One onAction(action) callback with a string union for every bar control except Done and Exit, which have their own props.
- Why: Agreed with the owner on the first Builder pass.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A6
- Choice: canUndo and canRedo default to false, canMoveUp and canMoveDown to true, size to empty, marks to none.
- Why: Nothing to undo until told; a move is allowed until told otherwise.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A7
- Choice: The parent holds the open layer's state (pageOpen) and passes the layer in as a child of the bar. It sits outside the bar's scrolling box so it is not clipped. The page menu itself moves to A3.
- Why: Agreed with the owner on the first Builder pass; criterion 6 needs the parent to hold the one open layer.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A8
- Choice: The focus ring on a bar control is --ground, drawn inside the control (offset -2px). Where the control's fill is Poured grey (hovered, or Publish) it is --fg. The story helper expectFocusRing takes a token parameter, default --fg.
- Why: Agreed with the owner for the --ground ring; the global ring is Ink, the bar's own fill. The --fg case follows from the same reason.
- Kind: unspecified
- Where: app/globals.css, stories/focus-ring.ts
- Verdict: right

## A9
- Choice: Bar type is 12px, and 14px from 1024px wide.
- Why: The widest bar (image mode) is 765px at 14px and does not fit the 706px available at 768, so a label would be cut. At 12px it fits.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A10
- Choice: Moves to A3 (the code is on wip/editor-kit-a3, not in this PR). Menu items are buttons with tabIndex -1, so the open menu is not a row of Tab stops: focus enters on the first item (or Delete, coming back), Up, Down, Home and End move it, and Tab or Shift+Tab closes the menu through onClose and lets focus move on. The delete question keeps Tab and Shift+Tab between its two buttons (trapTab). Changed in pass 2 (was: every item a Tab stop).
- Why: Finding 3 of the first critique; the menu role and the alertdialog role each promise this.
- Kind: unspecified
- Where: not in this PR (A3)
- Verdict: right

## A11
- Choice: Corrected on the owner's word at wrap: text mode now has dividers between mark kinds, as in the sketch: headings (H2, H3) | bold, italic, link | list, quote | clear | Done. A kind with no mark passed draws no group, rule or gap, so a heading block shows headings | inline | quote | clear.
- Why: The earlier "noticed and not done" was wrong; the owner asked for the dividers back.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: wrong. The owner: "bring back the dividers between mark kinds in text mode, as in the sketch: headings | bold, italic, link | list, quote | clear | Done." Fixed in the wrap fixes.

## A12
- Choice: The save status in the bar is editor-save, not A1's editor-status, which is visually hidden. The heading block story passes every mark except List, as the SPEC says only that no List shows.
- Why: A1's class would hide the status; the SPEC names only List for a heading block.
- Kind: unspecified
- Where: app/globals.css, stories/FloatingBar.stories.tsx
- Verdict: right

## A13
- Choice: The bar-morph film is not made. The render README says motion mode does not support Storybook targets, and the SPEC now marks bar-morph not filmable with a G11 exception. Pass 2 dropped the motion entry from the render plan (the harness takes a target with no motion key as before), so the plan no longer triggers on the Page mode switch. The ModeMorph play function checks one bar element and the 0.32s duration. No motion baseline was made: the stories did not exist before this build.
- Why: Follows the SPEC's not-filmable line; the film is owed on /edit.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right

## A14
- Choice: Corrected in pass 2: the first pass's compact form had lines past 140 characters, which this entry wrongly denied. The code is unpacked (imports, props destructuring, the menu and question elements), with the stop line now 390.
- Why: F33; the owner raised the stop line for this PR.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A15
- Choice: Two site tests were narrowed: tokens.test.ts leaves .editor- rules out of its one-focus-ring-rule count, and editor-kit.test.ts reads the kit CSS from its first marker to the end of the file, and its "no outline" check became "outline only on the bar".
- Why: The bar needs its own ring colour; the global ring is Ink on Ink there. Both checks still run on everything else.
- Kind: unspecified
- Where: tests/site/tokens.test.ts, tests/site/editor-kit.test.ts
- Verdict: right

## A16
- Choice: direction.md: the palette lines trade the panel, divider and save-bar places for the bar, its outline, the page menu and the frame; an Editor chrome section was added; the four editor references end with "superseded by S9". The frame's places are written whole, as the SPEC says.
- Why: Criterion 45.
- Kind: unspecified
- Where: docs/direction.md
- Verdict: right

## A17
- Choice: Replaced in pass 2. The bar is a flex row: a scrolling strip and, beside it, a pinned end (Done, or in page mode the save status with Try again, and Publish). The strip ends where the pinned end begins, so nothing is drawn under it. At 375 the "Not saved" bar fits: icon, status, Try again and Publish pinned; the preview buttons, undo, redo and Page scroll. With a layer open in the slot its opener is scrolled into view.
- Why: Criteria 20 and 21 as the owner reworded them.
- Kind: unspecified
- Where: .atelier/renders/editor-bar/longest-string.light.sm.png
- Verdict: right

## A18
- Choice: The stateful stories put a row of "Page mode", "Text mode", "Image mode" and "Block mode" buttons under the bar, styled with A1's editor-btn class, as story chrome only.
- Why: The SPEC asks for a mode switch that stands in for selecting a block.
- Kind: unspecified
- Where: stories/FloatingBar.stories.tsx
- Verdict: right

## A19
- Choice: In page mode the bar reads phone, tablet, desktop, undo, redo, Page, then the save status, then Publish, at every width. Pinning the status with Publish while Page scrolls puts Page first, and one DOM order keeps Tab order equal to visual order.
- Why: The owner's decision on criteria 20 and 21 (Page scrolls, status and Publish pinned) needs this order. Settled by the owner: criterion 9 now reads previews, undo, redo, Page, the save status, Publish, at every width.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A20
- Choice: The bar's width still comes from a ResizeObserver that sets --bar-width, and CSS transitions it. CSS alone cannot do it: the bar's width is content-sized in every mode, so its computed value is the same keyword before and after a mode change and nothing transitions; interpolate-size only animates between a length and a keyword, and the project uses neither it nor calc-size. The direction's Editor chrome section and its Motion stack line now say script reads the bar's content width.
- Why: The Critic's note on "script only reading the pointer and keys".
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, docs/direction.md
- Verdict: right

## A21
- Choice: Esc with a layer open (the page menu, in A3), and focus anywhere in the bar, calls onAction("page"), which the parent treats as the Page press and so closes the menu. With nothing open it fires onExit or onDone.
- Why: The bar already knows pageOpen; a new action name or prop would add surface for the same result.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A22
- Choice: The italic glyph was redrawn 12 units tall (y 6 to 18) with wider serifs, drawn at the bar's 20px like every glyph, so its height equals the cap height of the 14px letters. Stroke unchanged at 1.5.
- Why: Critique finding 6.
- Kind: unspecified
- Where: components/icons.tsx
- Verdict: right

## A23
- Choice: Pass 3 carved the page menu out for A3. The bar keeps the Page button, the children slot and Esc routing. The slot is placed by one generic class, editor-layer. One story, EscapeClosesLayer, fills the slot with a plain element and plays the Esc routing and the Page button's scroll into view at 375.
- Why: The owner chose the split; the bar's side of criteria 6 and 7 stays testable without the menu.
- Kind: unspecified
- Where: app/globals.css, stories/FloatingBar.stories.tsx
- Verdict: right

## A24
- Choice: The "longest string" state is a new story, LongestString: page mode, Not saved with Try again beside Publish, undo and redo live. At 375 it is pixel-identical to the not saved shot (the strip clips the same), which the render warns about. Image mode, the widest bar, is the image mode target. After the wrap fix the saved draft shot is also identical to default at 375, for the same reason.
- Why: The SPEC's Data to cover names the widest page bar and the widest bar of all.
- Kind: unspecified
- Where: stories/FloatingBar.stories.tsx
- Verdict: right

## A25
- Choice: Wrap fix 1. The bar's width is the strip plus the pinned end plus the two border pixels, with no rounding up, so Publish meets the inner edge at fractional widths.
- Why: Critic finding 2; Math.ceil left up to a pixel of bar fill past Publish.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict line; listed in the PR for the owner.

## A26
- Choice: Wrap fix 2, as the owner decided ("Script measures, CSS moves"). CSS scroll-snap (x mandatory, each control snaps at its left) does all the scrolling; the script never sets a scroll position. The script reads the strip's scrollLeft and its controls' edges, and sets the strip's width so it ends on a control's right edge (the last edge that leaves the chevron cell 32px), re-running when the scroll comes to rest (scrollend, plus a 120ms debounced scroll as the fallback), on resize and on a mode change. Setting the width leaves the rest position a snap point, so it does not loop. Under 768 the track ends in a 100vw spacer (a ::after), so the last control can rest at the strip's left edge; the spacer is dropped when everything fits. The wrap is placed with left and right set to the margin so the script reads the room from the computed left; its max-width is gone since fit-content stops at the room. A play, expectWholeControls, checks at rest, scrolled to the end, back at the start and after a focus on the last control that no control is part visible, and that the strip, the chevron cell and the pinned end meet.
- Why: The owner's reading of finding 3 and the second-round decision.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, app/globals.css, stories/FloatingBar.stories.tsx
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict line; listed in the PR for the owner.

## A28
- Choice: Second wrap round, fix 3 only. A disabled bar control fades its label and glyph (color at 40 percent of --ground) and keeps opacity 1, so its focus ring is the full token. The rule is scoped to .editor-surface, so A1's sign-in waiting button, which keeps opacity 0.4 on its box, is unchanged and A1's dialog is not touched. Disabled Publish keeps its outline and 40 percent label (criterion 11).
- Why: The owner's verdict on the Critic's finding 3.
- Kind: unspecified
- Where: app/globals.css, stories/FloatingBar.stories.tsx, tests/site/editor-kit.test.ts
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict lines; listed in the PR for the owner.

## A29
- Choice: The chevron cell and its edge cases. The cell (.editor-more, aria-hidden) sits between the strip and the pinned end and takes what the strip leaves (flex 1), so no bare bar fill sits between them while there is more to scroll. It reuses CaretGlyph (24px grid, 1.5px stroke) turned by CSS, right when there is more to the right and left when there is more only to the left (so at the end it points back), on solid bar fill with no fade, gradient or shadow. When nothing scrolls (everything fits) the cell is blank bar fill: at 768 and up it has no width, under 768 the bar is full width (criterion 20) so a blank stretch remains between the last control and the pinned end's rule, with no box or outline around it. Where the control that must show (Page beside "Not saved", Try again and Publish at 375) is wider than the room beside the pinned end less 32px, the cell is under 32px and the glyph is hidden (data-hint off) and not squeezed; the strip then shows that control alone. A control wider than the strip can rest part way across it, because CSS lets a snap area bigger than the port rest anywhere it covers it; the script then widens the strip to that control, and the snap carries it to the control's left edge, with no script scroll. Both left and right are not shown at once: one cell, one chevron.
- Why: The owner's wording on the chevron, and "if the room is narrower than the chevron needs, handle it".
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, app/globals.css
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict lines; listed in the PR for the owner.

## A30
- Choice: The existing scrollIntoView call in FloatingBar, on opening a layer (the page menu in A3), is still there, one plain call with inline and block "nearest". It writes a scroll position by the browser, from before the owner's decision. The snap and the strip's width script settle after it.
- Why: The coordinator said to keep it if it is only that, and log it so the owner can rule on it.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict lines; listed in the PR for the owner.

## A27
- Choice: docs/direction.md: the Editor chrome section says controls are grouped by 1px rules and each mark kind is its own group; that the strip scrolls and snaps, shows a control whole or not at all, with a chevron cell as a hint; and that script measures and never moves anything (it sets the bar's width for the morph, the strip's width and the chevron's direction, and never a scroll position). The Motion stack line's "reading the editor bar's content width" now reads "reading the editor bar's content width and its scrolling strip", the only words changed there.
- Why: The owner approved exactly that division of script and CSS; the old words left the strip out.
- Kind: unspecified
- Where: docs/direction.md
- Verdict: none yet. Made in the wrap fixes, after the owner's verdict line; listed in the PR for the owner.
