# Assumptions

## A1
- Choice: New components FloatingBar and PageMenu, and the helper arrowFocus in keys.ts (A1's onEscape and useReturnFocus are unchanged).
- Why: The SPEC asks for them; no manifest exists (G1 exception in the SPEC) and nothing in the system covers them.
- Kind: invented-component
- Where: components/editor/FloatingBar.tsx, components/editor/PageMenu.tsx, components/editor/keys.ts
- Verdict:

## A2
- Choice: Nine new glyphs on the 24px grid at 1.5px stroke: PhoneGlyph, TabletGlyph, DesktopGlyph, UndoGlyph, RedoGlyph, UpGlyph, DownGlyph, CaretGlyph, ItalicGlyph. ErrorGlyph is A1's, reused.
- Why: The bar needs them and icons.tsx had none of these.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict:

## A3
- Choice: New classes after A1's blocks, under the editor- prefix: editor-bar-wrap, editor-surface, editor-bar, editor-track, editor-group, editor-pin, editor-save, editor-menu. The bar's controls reuse A1's editor-btn and editor-fill with descendant overrides under editor-surface.
- Why: G1 exception, no manifest; every color is --fg or --ground.
- Kind: invented-component
- Where: app/globals.css
- Verdict:

## A4
- Choice: The italic mark is a slanted I glyph (ItalicGlyph), labelled "Italic", not an upright letter.
- Why: Agreed with the owner on the first Builder pass; C57 bars italic type.
- Kind: unspecified
- Where: components/icons.tsx, components/editor/FloatingBar.tsx
- Verdict:

## A5
- Choice: One onAction(action) callback with a string union for every bar control except Done and Exit, which have their own props.
- Why: Agreed with the owner on the first Builder pass.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A6
- Choice: canUndo and canRedo default to false, canMoveUp and canMoveDown to true, size to empty, marks to none.
- Why: Nothing to undo until told; a move is allowed until told otherwise.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A7
- Choice: The parent holds the page menu's open state and passes PageMenu in as a child of the bar. The menu sits outside the bar's scrolling box so it is not clipped.
- Why: Agreed with the owner on the first Builder pass; criterion 6 needs the parent to hold the one open layer.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, components/editor/PageMenu.tsx
- Verdict:

## A8
- Choice: The focus ring on a bar control is --ground, drawn inside the control (offset -2px). Where the control's fill is Poured grey (hovered, or Publish) it is --fg. The story helper expectFocusRing takes a token parameter, default --fg.
- Why: Agreed with the owner for the --ground ring; the global ring is Ink, the bar's own fill. The --fg case follows from the same reason.
- Kind: unspecified
- Where: app/globals.css, stories/focus-ring.ts
- Verdict:

## A9
- Choice: Bar type is 12px, and 14px from 1024px wide.
- Why: The widest bar (image mode) is 765px at 14px and does not fit the 706px available at 768, so a label would be cut. At 12px it fits.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A10
- Choice: Menu items are plain buttons in tab order, with Up, Down, Home and End on top. No roving tabindex.
- Why: Fewer lines; Tab still reaches every item.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A11
- Choice: Noticed and not done: text mode has one group of marks, with no dividers between mark kinds as the sketch has.
- Why: Not asked by a criterion.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A12
- Choice: The save status in the bar is editor-save, not A1's editor-status, which is visually hidden. The heading block story passes every mark except List, as the SPEC says only that no List shows.
- Why: A1's class would hide the status; the SPEC names only List for a heading block.
- Kind: unspecified
- Where: app/globals.css, stories/FloatingBar.stories.tsx
- Verdict:

## A13
- Choice: The bar-morph film cannot be made. The render README says motion mode does not support Storybook targets, so all four checks read not-checked and no strip is written, and the SPEC has no G11 exception for it (F50). The plan's trigger is a click on the Page mode switch, because the "text mode" target starts in text mode (so its still is honest) and a click on Text would film nothing. No motion baseline was made: the stories did not exist before this build.
- Why: Follows the plan as the SPEC names it as closely as the target allows.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A14
- Choice: Code kept in the compact form of the first pass (grouped destructuring, one-line unions, imports on one line, all under 140 characters) so the count stays under the 350 stop line. Nothing was removed to get there.
- Why: The repo has no formatter config; the expanded form added about 40 lines.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A15
- Choice: Two site tests were narrowed: tokens.test.ts leaves .editor- rules out of its one-focus-ring-rule count, and editor-kit.test.ts reads the kit CSS from its first marker to the end of the file, and its "no outline" check became "outline only on the bar".
- Why: The bar needs its own ring colour; the global ring is Ink on Ink there. Both checks still run on everything else.
- Kind: unspecified
- Where: tests/site/tokens.test.ts, tests/site/editor-kit.test.ts
- Verdict:

## A16
- Choice: direction.md: the palette lines trade the panel, divider and save-bar places for the bar, its outline, the page menu and the frame; an Editor chrome section was added; the four editor references end with "superseded by S9". The frame's places are written whole, as the SPEC says.
- Why: Criterion 45.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## A17
- Choice: At 375 the widest page bar ("Not saved" with Try again) scrolls sideways, and at scroll 0 Publish, pinned at the right, covers the end of the status. Nothing is truncated, it is reached by scrolling.
- Why: Criteria 20 and 21 pull against each other at 375; 20 is specific.
- Kind: unspecified
- Where: .atelier/renders/editor-bar/longest-string.light.sm.png
- Verdict:

## A18
- Choice: The stateful stories put a row of "Page mode", "Text mode", "Image mode" and "Block mode" buttons under the bar, styled with A1's editor-btn class, as story chrome only.
- Why: The SPEC asks for a mode switch that stands in for selecting a block.
- Kind: unspecified
- Where: stories/FloatingBar.stories.tsx
- Verdict:
