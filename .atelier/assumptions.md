# Assumptions

## A1
- Choice: Four new components in `components/editor/` (BlockFrame, AddBlockLine, BlockPicker, SettingsPopover), two glyphs in `components/icons.tsx` (PlusGlyph, HandleGlyph), and these classes in `app/globals.css`: editor-block, editor-frame, editor-handle, editor-point, editor-add, editor-add-btn, editor-picker, editor-popover, editor-empty. All reuse FloatingBar's `editor-surface` and `editor-layer`, PageMenu's `useReturnFocus`, `onEscape` and the existing global focus ring. No manifest exists, so each is logged.
- Why: The SPEC asks for these pieces by name and the system has nothing like them.
- Kind: invented-component
- Where: components/editor/BlockFrame.tsx, AddBlockLine.tsx, BlockPicker.tsx, SettingsPopover.tsx, components/icons.tsx, app/globals.css
- Verdict:

## A2
- Choice: NEEDS THE OWNER'S RULING. The new pieces draw colour in places the two palette lines of docs/direction.md do not name, and I did not edit the direction (the SPEC does not list it). The places: (1) the add line's 2px --fg line and its "+" button, Ink fill with a Poured grey glyph and a 1px Poured grey line outside it; (2) the block picker's and the settings popover's surface, drawn like the page menu (Ink fill, Poured grey type, 1px Poured grey outline, via `editor-surface`), though the direction names only the bar's fill and "its page menu's"; (3) the picker's filter field (1px Poured grey line under it), the popover's text fields (1px Poured grey outline) and checkbox (1px Poured grey outline, Poured grey fill when checked, Ink focus ring when checked); (4) the picker's highlighted row, the two colours traded as a menu control under the pointer; (5) the popover's mono title in Poured grey on Ink. Still only --fg and --ground, no third colour.
- Why: The direction's palette lines name places one by one. Each of these needs a place there, or a ruling that the page menu's places extend to the picker and the popover. Needs the owner.
- Kind: unspecified
- Where: app/globals.css (block frame, add line, picker and popover section); docs/direction.md (Palette)
- Verdict:

## A3
- Choice: The corner points and the handle each keep a 44 by 44px hit area centred on the 12px point (or on the handle's 24 by 36px tab), so about 16px of each point's invisible area lies over the block's corner, and the handle's hit area reaches 8px into the block. The handle's tab sits in the page gutter at the block's left edge. Between 768px and about 1100px the gutter (4vw of padding, 31px at 768) is narrower than the handle's hit area (about 36px outside the edge), so a few pixels of it fall outside the viewport.
- Why: Criterion 4 asks for 44px hit areas and criterion 36 says the outline and points never cover the block's content, so the hit area is invisible and the marks stay outside. The gutter is the only room that does not cover content.
- Kind: unspecified
- Where: app/globals.css (.editor-handle, .editor-point)
- Verdict:

## A4
- Choice: Only the two top corner points are Tab stops (`tabindex` 0). The two bottom points are `tabindex` -1: a pointer can still use them and a screen reader can still name them, but Tab skips them, since each one moves the same edge as the top point on its side.
- Why: A selected block would otherwise cost five Tab stops, and the bottom pair does nothing the top pair does not.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A5
- Choice: BlockFrame selects its block on a pointer press inside the block (`onSelect`). The kit has no key for selecting a block: how a keyboard user picks one is not in the 47 criteria, so it is left to the page that mounts the kit.
- Why: The promise says the keyboard does what the pointer does, but criteria 4, 19, 23, 32, 38 and 40, which hold it, do not name selection. Adding a Tab stop on every block would put 14 stops on a page. Needs the owner's eye.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A6
- Choice: The picker closes on Tab, as the page menu does, so nothing is left open behind focus. The settings popover does not: it has several fields that Tab has to walk through, and only Esc closes it. Neither traps focus.
- Why: The SPEC says only that Esc closes the top layer and returns focus. The page menu set the precedent for the picker; a form needs Tab.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx, SettingsPopover.tsx
- Verdict:

## A7
- Choice: The picker takes plain strings for the block types and `onPick` gives one back. The ten names in the stories are the schema's ten types, named in words ("Section heading", "Text", "Image", "Gallery", "Video", "Before / after", "Divider", "Quote", "Metrics", "Spacer"), kept in `stories/fixtures.ts`.
- Why: The kit may not import from `lib/`, so the schema's names cannot be read there. The labels follow the sketch's list.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx, stories/fixtures.ts
- Verdict:

## A8
- Choice: The add line is a child of the block's wrapper (BlockFrame's children, after the block) and lies over the gap under it, as wide as the wrapper, with the same height as the gap (`--block-gap`). Pointer hover anywhere in the gap shows the line and the "+". The header wall has its own line under it. The line ends the page too, under the last block.
- Why: A line that is absolute inside a wrapper takes no layout space and needs no measuring. The sketch draws it as a seam line over the full width.
- Kind: unspecified
- Where: components/editor/AddBlockLine.tsx, app/globals.css (.editor-add)
- Verdict:

## A9
- Choice: The "+" is a 44px square, with no rounding. The sketch shows a circle.
- Why: Nothing in the direction rounds a corner, and the page is built of squares and rules.
- Kind: unspecified
- Where: app/globals.css (.editor-add-btn)
- Verdict:

## A10
- Choice: BlockFrame takes the first element child as the block, measures it (a ResizeObserver, read in a layout effect, set to the wide case on the server) and reads the columns from where it sits. `start` and `span` are optional: left out, the block keeps its public layout and the frame hugs it; given, the wrapper takes that width and starts on that seam from 768 and the block fills it. The wrapper is `display: flow-root` and `position: relative`.
- Why: A block set by a preset (an inline picture is 7 columns wide) has no `start` or `span`, and the frame must still hug it. How a span is stored is the cms window's open question.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx, app/globals.css (.editor-block)
- Verdict:

## A11
- Choice: Conventions C22 to C24 are met with a named constant (`STACKED_BELOW_PX`), a ResizeObserver and a plain `useLayoutEffect`, not an isomorphic wrapper. React 19 no longer warns about a layout effect on the server, so there is nothing to wrap.
- Why: No isomorphic layout effect exists in the repo and one use does not need one.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A12
- Choice: BlockFrame takes pointer capture in a try and ignores the refusal. A browser refuses to capture a pointer a script made, which is what Storybook's `userEvent.pointer` makes, and the drag still tracks moves over the control.
- Why: Without it the pointer-drag story and test throw before they reach the code under test. A real pointer is captured, so the drag holds outside the control.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A13
- Choice: In the whole-page story the three presets are Inline 7, Wide 10 and Full 12 columns, from 1, and "Full" is exactly 12. At 600 to 1023px the public layout's Inline is 8 columns and under 600 it is 12, so a preset button gives a span that differs from the public one there. The bar's preset buttons show the preset whose span matches, or none.
- Why: The SPEC leaves the storage and the preset mapping to the cms window.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict:

## A14
- Choice: In the whole-page story, Duplicate, Delete, Replace image, Alt text, Caption, the device buttons, undo and redo, and the pointer drag of a block do nothing. Moving by the bar's arrows or the handle's keys, adding from the picker, the presets, resizing, the page menu, the settings popover and Publish do work.
- Why: Delete and Duplicate would destroy or copy without the question in words, which belongs to the cms and the later PRs. Reordering by pointer is Puck's.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict:

## A15
- Choice: Noticed, not done: FloatingBar knows the page menu as its one layer (`pageOpen`). With the settings popover open and focus on a bar control, Esc runs Done and deselects the block (closing the popover with it), not just the popover. With focus in the popover, Esc closes it alone, as criterion 7 says.
- Why: Changing FloatingBar is out of scope for this PR.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A16
- Choice: In the whole-page story the first picture is the first Image block (an Inline one). The header's cover is part of the header block, which is selectable as a whole and has no preset buttons.
- Why: The header is one block on the wall, and the Core task names a picture to make full width.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict:

## A17
- Choice: Every wrapper holds an always-mounted `role="status"` line (screen-reader only) that reads "Columns a to b of 12" while the block is selected and is empty otherwise, so there are 15 empty live regions on the whole page. It is a real box that takes no room, not `display: contents`.
- Why: Failure F29 says a live region has to be mounted before it is filled for the announcement to be reliable.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A18
- Choice: The render plan has 36 targets, the 19 states and 17 extra stories (the other settings popovers, the picker's hover, focus and long label, the add line's focus, the whole page with a block selected, the core task pressed through, the layout check, one layer, add a block, the frame's keyboard limits and pointer drag, and the frame on the longest title). It has no motion block: both transitions are marked not filmable in the SPEC, so there is no motion baseline either. `--motion-tokens atelier.motion.json` and `--spec` are on the command.
- Why: The SPEC names states, not stories. The extras are the stories whose play functions hold the criteria, and the harness runs them.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A19
- Choice: The two points on a side and the handle show the global focus ring (2px --fg, 2px offset) around their 44 by 44px box, not around the 12px mark.
- Why: Criterion 4 says the global 2px focus outline, and Failure F-lessons ask the ring itself to be checked, which the stories do.
- Kind: unspecified
- Where: app/globals.css
- Verdict:
