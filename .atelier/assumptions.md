# Assumptions

## A1
- Choice: New components `IndexEditList` and `IndexEditRow` (and a private `NewRow`), in one file. The edit row wraps the public `IndexRow` unchanged, between a grip button and an eye button.
- Why: The SPEC says the edit row wraps `IndexRow` and `components/IndexRow.tsx` is not edited; nothing in the manifest does reorder, hide or create on a list.
- Kind: invented-component
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A2
- Choice: G1 exception, every new class: `.index-edit-list`, `.index-edit-row` (with `[data-row]`, `[data-hidden]`, `[data-carried]`), `.index-edit-btn`, `.index-edit-grip`, `.index-edit-eye`, `.index-new`, `.index-new-btn`, `.index-new-message`. Selectors: `.index-list.index-edit-list`, `.index-edit-list .index-row`, `.index-edit-list .index-title`, `.index-edit-list > .index-new`, `.index-new .editor-input`, `.index-new-message:not(:empty)`, `.index-new-message svg`, `.index-edit-row[data-hidden] .index-row`, `.index-edit-row[data-carried] .index-edit-grip`. Also `.index-edit-grip svg` (the grip's glyph at 28px so the dots read). One edit to the existing pointer-dot cursor rule: `.index-edit-grip` is added to its `:not()` list so the grip keeps its own grab cursor over the edit canvas.
- Why: No manifest exists yet; the SPEC's G1 exception asks for every new class and selector to be listed here.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A3
- Choice: G1 exception, new tokens: none. No new custom property; every value is `--fg`, `--ground`, `--rule-slab`, `--rule-divider`, `--editor-shadow`, `--editor-radius`, `--font-mono`, `--type-mono-min`, `--type-mono-max`. New glyphs `EyeGlyph` and `EyeOffGlyph` in `components/icons.tsx`, drawn like the others (24 grid, 1.5 stroke).
- Why: Same G1 exception as A2.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict:

## A4
- Choice: "(added)" item, for the owner's ruling: the "no studies" state. The list shows the new row alone, with its slab above and the list's slab below.
- Why: The SPEC marks it "(added)" and lists it under Open questions.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A5
- Choice: "(added)" item, for the owner's ruling: `onHide(id, hidden)` and `onMove(from, to)` carry the study's `id` (a new field on `IndexEditEntry`, beside `hidden`) and places counted from 0.
- Why: The SPEC marks it "(added)". The public `IndexEntry` has no id, so the edit entry adds one rather than guessing from `href`.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A6
- Choice: "(added)" item, for the owner's ruling: the eye's names are "Hide <title>" and "Show <title>", with `aria-pressed` true when the study is hidden. The grip is named "Move <title>".
- Why: The SPEC says the name says what a press does and the button carries `aria-pressed`. A name that flips with a pressed state is read by some screen readers as a double signal; the SPEC asked for both.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A7
- Choice: "(added)" item, for the owner's ruling: the pending wording is "Creating <title>" (the trimmed title), shown in the same live line as the other messages.
- Why: The SPEC marks it "(added)".
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A8
- Choice: "(added)" item, for the owner's ruling: Esc in the new row's field discards a typed title with no warning, and focus returns to "+ New case study".
- Why: The SPEC marks it "(added)".
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A9
- Choice: For the owner's ruling: the dashed new row KEEPS a 6px slab rule above it (the `li` is `.slab`), and the dashed 1px outline is on the button inside it. The list's closing slab stays below. The edit row's own slab runs grip to eye (on the `li`), not on the link, so the rules are one length.
- Why: `docs/direction.md` says "Never: an index row ... without a slab rule above it", and the SPEC does not say whether the new row counts as an index row. Keeping the slab follows the direction to the letter. The alternative is a dashed row with no slab, one line to change.
- Kind: unspecified
- Where: app/globals.css, components/editor/IndexEditList.tsx
- Verdict:

## A10
- Choice: For the owner's ruling: a hidden row's small type (the year, 12 to 16px mono) and its Anton title are at `opacity: 0.5`, which is about 2.9:1 against the ground in both themes (computed from the two tokens, grain not counted), below 4.5:1 for the small year and just below 3:1 for the large title. The SPEC asks for half strength, so it is built as asked; the eye and the grip stay at full strength.
- Why: The SPEC says half strength. The direction's lowest dimmed text is 62 percent (4.5:1). A hidden study is meant to read as set back, but the contrast should be ruled on. A change is one value in `.index-edit-row[data-hidden] .index-row`.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A11
- Choice: The row's reorder by pointer follows the pointer with a `translateY` on the row, and finds the new place on release as the count of other rows whose middle is above the pointer. The other rows do not shift out of the way while it is held.
- Why: The SPEC only asks for `onMove(from, to)` once on release and the carried look. Shifting the rest would need a transition or a per-move re-layout, and the SPEC says no motion that starts on its own.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A12
- Choice: The grip's hit area is 44 by 44px (`min-width`, `min-height`) and centred on the row's height; the eye the same. At 375 the two columns and the 0.75rem gaps leave the title about 115px at the first line; the longest title wraps to seven lines and nothing scrolls sideways. `overflow-wrap: anywhere` on the edit list's title so a long word cannot push the eye out.
- Why: Criterion 14 needs 44px targets that the title does not cover, which costs width at 375.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A13
- Choice: The list's move status line clears itself 1000ms after it is set (`STATUS_MS`), so the same words can be heard again and an old move is not left in the status (F37).
- Why: The SPEC says the status mounts empty and says each move. It does not say when it clears.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A14
- Choice: When `pending` goes from true to false with no `error`, the new row closes (title cleared) and focus goes back to "+ New case study". Esc is ignored while pending.
- Why: The SPEC covers pending and error but not what a success looks like to the kit. The parent shows the new study by passing a longer `rows`; the row has to close for the list to read as it was.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A15
- Choice: The messages ("Give it a title", "Creating <title>", the error) share one always-mounted `role="status"` line under the field, mounted empty when the row opens, and the field points at it with `aria-describedby` and takes `aria-invalid` for the blank and error messages. An Ink error glyph sits beside the blank and error messages (not "Creating"), as the direction says errors do.
- Why: One live line is heard whatever the message; the direction asks for an icon beside error words, and F29 asks for a real mounted box.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A16
- Choice: Words on the new row: "+ New case study" is plain text in the button (the "+" is a character, not a glyph), and the field's name is "Case study title". The field takes `.editor-input` with its border set to Ink (`.index-new .editor-input`), since the editor's own is Poured grey for Ink layers.
- Why: The SPEC gives the closed words but not the field's name; the editor field's grey border would not show on the Poured ground.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx, app/globals.css
- Verdict:

## A17
- Choice: The carried row follows the pointer with an inline `transform`, and the grip's `touch-action` is `none` (F10) so a touch drag is not taken as a scroll. The press also focuses the grip, because Safari does not focus a button on press and Esc would then miss it.
- Why: F10 and the cancel rule in criterion 6.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx, app/globals.css
- Verdict:

## A18
- Choice: Focus follows a moved row by a layout effect that refocuses the grip when focus has fallen to the body after a move the row itself asked for.
- Why: React may move the row's DOM node, and a browser drops focus from a node it moves; criterion 5 says focus stays on the grip.
- Kind: unspecified
- Where: components/editor/IndexEditList.tsx
- Verdict:

## A19
- Choice: Stories for the extra behaviors (`DragByGrip`, `CancelledDrag`, `KeyboardMove`, `HideThenMoveToTop`, `NewRowEscape`, `NewRowCreated`) are in the render plan as `play-*` targets so their play functions run in the harness. They are not SPEC states. The story `Stateful` wrapper stands in for the cms and holds the rows. Fixture rows come from `manyRows` in `stories/fixtures.ts` (8 rows, with the 71-character title).
- Why: The play run is the proof for moves said in a status line; the SPEC's walk has no done-when.
- Kind: unspecified
- Where: stories/IndexEditList.stories.tsx, .atelier/render-plan.json
- Verdict:

## A20
- Choice: Core task names no control ("Hide the second study, then move it to the top."), so the walk is blind. The walk starts on the Default story's iframe, which holds local state.
- Why: Brief from the parent session.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict:

## A21
- Choice: `docs/direction.md` edits for criterion 16: the hidden row's half strength and the dashed outline are added to Ink's "only on" list, the carried row's fill to Poured grey's, the carried row to the shadow lines (palette, Light and motion, Editor chrome), and one new Editor chrome bullet describes the edit row and the new row.
- Why: The SPEC says direction.md changes with the PR where a color is drawn in a new place.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## A22
- Choice: Four existing site tests were updated because they pin the editor's rules by name: the one-shadow list (adds `.index-edit-row[data-carried]`), the direction's carried-block wording (adds the index row carried by its grip), "only editor rules read the corner token" (also `.index-edit-*` and `.index-new-*`), and the grain test's list of rules that may paint the ground (also `.index-edit-*`, since a carried row is an opaque fill on purpose, as a carried block is). The new chrome words are 12px, 14px from 1024px, as the direction says.
- Why: These tests would otherwise fail on a change the SPEC asks for. tests/site is the site lane's.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts, tests/site/tokens.test.ts
- Verdict:

## A23
- Choice: Noticed and not done: the public `/work` page and `IndexList` still have no way to show a hidden study differently; the cms decides which rows it passes. Also the pointer dot's `cursor: none` rule excludes the grip but the carried row's own `cursor: grabbing` is overridden by it on the `li` inside `[data-edit-canvas]`; the grip's own cursor shows. Not changed.
- Why: Out of the SPEC's scope.
- Kind: unspecified
- Where: app/globals.css (pointer-dot section)
- Verdict:
