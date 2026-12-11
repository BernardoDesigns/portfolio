# Assumptions

## A1
- Choice: Four new components in `components/editor/` (BlockFrame, AddBlockLine, BlockPicker, SettingsPopover), two glyphs in `components/icons.tsx` (PlusGlyph, HandleGlyph), and these classes in `app/globals.css`: editor-block, editor-frame, editor-handle, editor-point, editor-add, editor-add-btn, editor-picker, editor-popover, editor-empty. All reuse FloatingBar's `editor-surface` and `editor-layer`, PageMenu's `useReturnFocus`, `onEscape` and the existing global focus ring. No manifest exists, so each is logged.
- Why: The SPEC asks for these pieces by name and the system has nothing like them.
- Kind: invented-component
- Where: components/editor/BlockFrame.tsx, AddBlockLine.tsx, BlockPicker.tsx, SettingsPopover.tsx, components/icons.tsx, app/globals.css
- Verdict: right

## A2
- Choice: Changed on the revise pass, now that the SPEC puts the two palette lines of docs/direction.md in scope. Added to the Poured grey line: the 1px line outside the add line's "+", the picker's and the settings popover's 1px outline, the picker's filter field's 1px underline, the popover text fields' 1px outline, the checkbox's 1px outline and its checked fill, the picker's highlighted row's fill, the 1px line at the edge of a block's focus ring, and "and on the picker's and the popover's fields" after the focus ring on the bar and its page menu. Added to the Ink line: the add line's 2px line, the add button's fill, the picker's and the settings popover's fill, type on the picker's highlighted row, a block's 2px focus ring inside its edge, and "and on the checked checkbox" after the focus ring on a bar or menu control that sits on Poured grey. Nothing else in the file changed. I re-read both lines against everything the pieces draw in both themes (frame, handle, points, the new focus ring on the block, add line, picker, popover, checkbox) and found no other place.
- Why: The Critic's finding 4, and the SPEC's new line letting the direction's palette lines change where the pieces and the direction disagree.
- Kind: unspecified
- Where: app/globals.css (block frame, add line, picker and popover section); docs/direction.md (Palette)
- Verdict: right

## A3
- Choice: The corner points and the handle each keep a 44 by 44px hit area centred on the 12px point (or on the handle's 24 by 36px tab), so about 16px of each point's invisible area lies over the block's corner, and the handle's hit area reaches 8px into the block. The handle's tab sits in the page gutter at the block's left edge. Between 768px and about 1100px the gutter (4vw of padding, 31px at 768) is narrower than the handle's hit area (about 36px outside the edge), so a few pixels of it fall outside the viewport.
- Why: Criterion 4 asks for 44px hit areas and criterion 36 says the outline and points never cover the block's content, so the hit area is invisible and the marks stay outside. The gutter is the only room that does not cover content.
- Kind: unspecified
- Where: app/globals.css (.editor-handle, .editor-point)
- Verdict: right

## A4
- Choice: Only the two top corner points are Tab stops (`tabindex` 0). The two bottom points are `tabindex` -1: a pointer can still use them and a screen reader can still name them, but Tab skips them, since each one moves the same edge as the top point on its side.
- Why: A selected block would otherwise cost five Tab stops, and the bottom pair does nothing the top pair does not.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict: right

## A5
- Choice: Resolved by criterion 52 on the revise pass. BlockFrame draws a button (`editor-pick`) over the block's box, a Tab stop ahead of the points, named by a new optional `label` prop (default "Block"). Enter or Space (the browser's click) selects; an always-mounted status reads "<label> selected". Esc on the frame, a point or the handle calls a new optional `onDeselect` and puts focus back on the button. It takes no pointer events, and the pointer still selects by pressing the block. Pass 3: the button is drawn before the block in the DOM (the block is the wrapper's second element, and CSS reads `.editor-pick + *` where it read `:first-child`), and the add line goes in a new optional `after` prop, drawn after the handle and points. So Tab reads the page in order: frame, what is inside the block, handle and points, the "+", the next frame. No positive tabindex. The button has no `aria-pressed`: a second press does nothing, so the "<label> selected" status line carries the state.
- Why: Criterion 52. A page with 15 blocks now has 15 more Tab stops, which the criterion asks for.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict: right

## A6
- Choice: The picker closes on Tab, as the page menu does, so nothing is left open behind focus. The settings popover does not: it has several fields that Tab has to walk through, and only Esc closes it. Neither traps focus.
- Why: The SPEC says only that Esc closes the top layer and returns focus. The page menu set the precedent for the picker; a form needs Tab.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx, SettingsPopover.tsx
- Verdict: right

## A7
- Choice: The picker takes plain strings for the block types and `onPick` gives one back. The ten names in the stories are the schema's ten types, named in words ("Section heading", "Text", "Image", "Gallery", "Video", "Before / after", "Divider", "Quote", "Metrics", "Spacer"), kept in `stories/fixtures.ts`.
- Why: The kit may not import from `lib/`, so the schema's names cannot be read there. The labels follow the sketch's list.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx, stories/fixtures.ts
- Verdict: right

## A8
- Choice: The add line goes in BlockFrame's `after` prop (since pass 3; it is drawn inside the block's wrapper after the handle and points, not among the children) and lies over the gap under it, as wide as the wrapper, with the same height as the gap (`--block-gap`). Pointer hover anywhere in the gap shows the line and the "+". The header wall has its own line under it. The line ends the page too, under the last block.
- Why: A line that is absolute inside a wrapper takes no layout space and needs no measuring. The sketch draws it as a seam line over the full width.
- Kind: unspecified
- Where: components/editor/AddBlockLine.tsx, app/globals.css (.editor-add)
- Verdict: wrong (the text was stale; corrected, no code change)

## A9
- Choice: The "+" is a 44px square, with no rounding. The sketch shows a circle.
- Why: Nothing in the direction rounds a corner, and the page is built of squares and rules.
- Kind: unspecified
- Where: app/globals.css (.editor-add-btn)
- Verdict: right

## A10
- Choice: BlockFrame takes the first element child as the block, measures it (a ResizeObserver, read in a layout effect, set to the wide case on the server) and reads the columns from where it sits. `start` and `span` are optional: left out, the block keeps its public layout and the frame hugs it; given, the wrapper takes that width and starts on that seam from 768 and the block fills it. The wrapper is `display: flow-root` and `position: relative`.
- Why: A block set by a preset (an inline picture is 7 columns wide) has no `start` or `span`, and the frame must still hug it. How a span is stored is the cms window's open question.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx, app/globals.css (.editor-block)
- Verdict: right

## A11
- Choice: Conventions C22 to C24 are met with a named constant (`STACKED_BELOW_PX`), a ResizeObserver and a plain `useLayoutEffect`, not an isomorphic wrapper. React 19 no longer warns about a layout effect on the server, so there is nothing to wrap.
- Why: No isomorphic layout effect exists in the repo and one use does not need one.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict: right

## A12
- Choice: BlockFrame takes pointer capture in a try and ignores the refusal. A browser refuses to capture a pointer a script made, which is what Storybook's `userEvent.pointer` makes, and the drag still tracks moves over the control.
- Why: Without it the pointer-drag story and test throw before they reach the code under test. A real pointer is captured, so the drag holds outside the control.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict: right

## A13
- Choice: In the whole-page story the three presets are Inline 7, Wide 10 and Full 12 columns, from 1, and "Full" is exactly 12. At 600 to 1023px the public layout's Inline is 8 columns and under 600 it is 12, so a preset button gives a span that differs from the public one there. The bar's preset buttons show the preset whose span matches, or none.
- Why: The SPEC leaves the storage and the preset mapping to the cms window.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict: right

## A14
- Choice: In the whole-page story, Duplicate, Delete, Replace image, Alt text, Caption, the device buttons, undo and redo, and the pointer drag of a block do nothing. Moving by the bar's arrows or the handle's keys, adding from the picker, the presets, resizing, the page menu, the settings popover and Publish do work. Corrected on the revise pass: the settings popover first did nothing on the header block (the header is not one of the items). It now opens with the header's two fields, a Slug text field and a "Hidden from the work page" checkbox (criterion 35's slug and hidden). The slug and the box hold no state in the story: they are fields to look at.
- Why: Delete and Duplicate would destroy or copy without the question in words, which belongs to the cms and the later PRs. Reordering by pointer is Puck's.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict: right

## A15
- Choice: Done on the revise pass, by criterion 53. FloatingBar has a new optional prop `settingsOpen` (default false), read next to `pageOpen`: while it is true, Esc runs the bar's `settings` action, which the page closes the popover with. Focus goes back to Settings by the popover's own return-focus on unmount. Nothing else in FloatingBar changed, and the cms lane's callers pass nothing new.
- Why: Criterion 53 and the SPEC's out-of-scope line allowing what criterion 53 needs from the bar.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict: right

## A16
- Choice: In the whole-page story the first captioned image (the Core task's words since the wrap, in place of "the first picture") is the first Image block (an Inline one). The header's cover is part of the header block, which is selectable as a whole and has no preset buttons.
- Why: The header is one block on the wall, and the Core task names a picture to make full width.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict: right

## A17
- Choice: Every wrapper holds two always-mounted `role="status"` lines (screen-reader only): one reads "<label> selected" while the block is selected, one reads "Columns a to b of 12" then, and both are empty otherwise, so there are 30 empty live regions on the whole page. It is a real box that takes no room, not `display: contents`.
- Why: Failure F29 says a live region has to be mounted before it is filled for the announcement to be reliable.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict: right

## A18
- Choice: The render plan has 36 targets, the 19 states and 17 extra stories (the other settings popovers, the picker's hover, focus and long label, the add line's focus, the whole page with a block selected, the core task pressed through, the layout check, one layer, add a block, the frame's keyboard limits and pointer drag, and the frame on the longest title). It has no motion block: both transitions are marked not filmable in the SPEC, so there is no motion baseline either. `--motion-tokens atelier.motion.json` and `--spec` are on the command.
- Why: The SPEC names states, not stories. The extras are the stories whose play functions hold the criteria, and the harness runs them.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right

## A19
- Choice: The two points on a side and the handle show the global focus ring (2px --fg, 2px offset) around their 44 by 44px box, not around the 12px mark.
- Why: Criterion 4 says the global 2px focus outline, and Failure F-lessons ask the ring itself to be checked, which the stories do.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A20
- Choice: The frame's own focus ring (the `editor-pick` button) is drawn inside the block's edge: a 1px Poured grey border, then a 2px Ink ring just inside it. It is not the global ring outside the box. On the Ink header wall the Ink ring does not show and the Poured grey line does.
- Why: A ring outside a block at the top of the page would be cut off the canvas, and one outline cannot show on both grounds. The inside draw follows the frame's own two-line rule.
- Kind: unspecified
- Where: app/globals.css (.editor-pick)
- Verdict: right

## A21
- Choice: Reworked on pass 3. The kit's `onDeselect` may return `false` ("I closed a layer, the block stays selected"). BlockFrame then keeps its hands off focus, and the popover's own return-focus puts it on the Settings button. Any other return deselects and focus goes to the frame. THIS IS THE PARENT'S JOB, and the cms lane must do it when it mounts the kit: the kit holds no layer state and there is no global key listener, so (1) the parent's `onDeselect` must close the open layer first and return false, and (2) the parent's edit root element needs one `onKeyDown` that sends Esc to the open layer when focus sits on any other canvas stop (a "+", another block's frame, a control inside a block). The whole-page story does both: `closeOrDeselect`, and one `onKeyDown` on a `div` around the page (not on document or window). Keys a layer, the bar or a frame has already used are stopped before they reach it. Wrap pass: the contract is now written as doc comments on `onDeselect`, `after` and `label` (BlockFrame) and on the layer props (FloatingBar). The bar also knows the block picker: a new optional `pickerOpen` (default false) sends a new `"picker"` BarAction on Esc, which the parent answers by closing the picker; the cms lane's callers ignore an action they do not know, and typecheck passes. A press on a dialog's title or padding used to drop focus to the body, where neither handler hears Esc: both dialogs now take `tabIndex={-1}` so focus stays inside. The dialog draws no ring of its own, since the surface ring rule only covers its descendants.
- Why: Criterion 52 and 53 and the SPEC's "Esc closes the top layer only". A layer closing a block's focus-return would otherwise land on the frame, not on Settings.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict: right

## A22
- Choice: Rechecked after the Tab order was fixed on pass 3. The bar is first in the page, so from the selected first Image the way back to the bar's Full is 13 Shift+Tab presses: 7 canvas stops (the "+" under the Text block, its link, its frame, the "+" under the heading, the heading's frame, the "+" under the header, the header's frame), then Done, Delete, Duplicate, Move down, Move up, Full. Forward from Publish, the first six stops are: Case study header, Add block, Section heading, Add block, Text, link. The KeyboardOnly play walks both with a bounded loop (150 presses at most). No shortcut key was added: the SPEC puts a global key listener out of scope.
- Why: The Core task has to be doable by keyboard alone, and it is, but it is long on a page of 15 blocks. Needs the owner's eye.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict: right

## A23
- Choice: The top points of a block within 28px of the page top (the header wall) move down by 4px and draw their mark against the block's top edge, so the focused point and its ring stay on the canvas. A block's own state decides it (`data-flush` on the two top points). Which points are Tab stops is unchanged. The left point's ring still reaches 28px beyond a block's left edge, which is left alone with the hit-area overlap.
- Why: The Critic's finding 5.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx, app/globals.css
- Verdict: right

## A24
- Choice: Storybook plays have no recorded pass in the harness manifest. The render harness marks a shot `error` when a play throws, so a clean manifest (no `error` shots) is the record that every play ran and held. The manifest lists shots, not plays, so no single play can be pointed to. What the DOM tests now cover: criteria 52 and 53, the tab order, Esc, the flush points. What still rests on plays alone: criterion 44's 0px layout check (LayoutUnchanged), the real-layout checks that each resize step lands on a seam (Resizing, KeyboardLimits, PointerDrag), the whole-page keyboard walk, pointer capture and grab and grabbing cursors in a real browser, and the focus ring colours.
- Why: Finding 9 of the Critic's list.
- Kind: unspecified
- Where: .atelier/renders/editor-kit-b/manifest.json
- Verdict: right

## A25
- Choice: The render plan gained one target each for the plays that had no run: HandleKeys, MoveWithHandle, EscapeAndClear, PickByPointer and EscapeClosesPopover, plus the new SettingsEscCanvas. Every story's play now has a run, and a clean manifest is its record (A24).
- Why: The Critic's note that these plays were outside the plan.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right
