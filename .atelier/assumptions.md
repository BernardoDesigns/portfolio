# Assumptions

## A1
- Choice: New story helper `stories/selected.tsx` (`Selected`): a selected block 120px down and the pointer menu hung under it, measured in the top window as the cms wiring does. Used by the SettingsPopover and EditorLook stories as the host the bar used to be.
- Why: two stories needed the same stand-in, and the pointer menu needs an anchor box a bare story does not have.
- Kind: invented-component
- Where: stories/selected.tsx
- Verdict:

## A2
- Choice: `Pill`'s `margin` prop is now required, and its fallback (read the margin from the wrapper's `left`) is gone.
- Why: the fallback read the old bar wrapper's `left`, which no longer exists, and both callers (pointer menu, page tools) already pass a margin.
- Kind: unspecified
- Where: components/editor/tools.tsx
- Verdict:

## A3
- Choice: `pageButton` in keys.ts looks only inside `.editor-chip-wrap` now, not `.editor-bar-wrap`.
- Why: the old wrapper class has no element and no CSS after the delete, so the selector half was dead.
- Kind: unspecified
- Where: components/editor/keys.ts
- Verdict:

## A4
- Choice: Removed `.editor-bar ~ .editor-menu` (and its `--menu-left`) from the CSS as bar-only. It also matched the page menu inside the chip wrap, but there the menu is `position: static` (`.editor-chip-wrap > .editor-layer`), so `left` never applied.
- Why: SPEC criterion 5 removes what only the old bar used; this rule did nothing for the chip.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: Also removed `.editor-save` (all three rules) and the `--editor-margin` / `.editor-bar-wrap` rules. Kept `.editor-bar`, `.editor-scroll`, `.editor-track`, `.editor-more`, `.editor-pinned`: the pill still uses all of them.
- Why: `.editor-save` was drawn only by the bar's page-mode end; the chip's page tools carry no status text.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A6
- Choice: Story `PageMenu/OpenFromBar` renamed `OpenFromChip`, and `EditPage/PickerEscFromBar` renamed `PickerEscFromMenu`.
- Why: the names said "bar"; the plays now open from the chip and press Esc from a menu control. Story ids change, so a render plan or play list that names the old ids needs the new ones.
- Kind: unspecified
- Where: stories/PageMenu.stories.tsx, stories/EditPage.stories.tsx
- Verdict:

## A7
- Choice: In the rehosted EditPage story, the pointer menu and the status chip come before `<main>` in the DOM, and a press inside `<main>` is marked (`inCanvas`) so the menu's outside-press fold skips it.
- Why: in /edit the canvas is an iframe the kit never hears; here it shares the document, so without the mark a press on a handle or the "+" would fold the menu. Chrome before main keeps the old Tab order the keyboard play relies on.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict:

## A8
- Choice: The old Done button has no equivalent, so plays that pressed Done now press Esc (from the block's frame, or from a menu control with no layer open), which deselects. Plays that read "Page tools" visible at rest now read the chip (`Saved · draft`, `Unpublished changes`) and, when the tools matter, open them from the chip first.
- Why: the pointer menu has no Done and the page tools open from the chip, as /edit does.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx, stories/PageMenu.stories.tsx
- Verdict:

## A9
- Choice: Tests: deleted the bar-only checks (the save-status span `editor-save`, Done pinned, mode announce, bar Esc source regexes, the page menu's `--menu-left`, the bar wrapper's fixed top). Re-aimed the shared ones at the chip's page tools and the pointer menu. Added one check that no file under components, stories or tests/site names the old bar (built from two halves so the test file does not name it) and that tools.tsx exports the eight shared pieces PointerMenu imports.
- Why: SPEC criterion 3 and the Proof line.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts, tests/site/file-field.test.ts
- Verdict:

## A10
- Choice: Noticed, not done: `docs/atelier-status.md` and older SPECs under `docs/specs/` still name the old bar. Not edited; the status file is updated at wrap.
- Why: SPEC scopes docs/atelier-status.md to wrap and leaves older specs as history.
- Kind: unspecified
- Where: docs/atelier-status.md, docs/specs/*.md
- Verdict:

## A11
- Choice: The repo has no story test runner, so the plays were run with a throwaway Playwright script (in the session scratchpad, not the repo) that loads each of the 85 stories in one headless Chromium and passes it when Storybook's render phase reaches finished with no error display. The render plan uses nine story-backed targets (chip at rest, page menu open, settings popover, image tools, text tools, phone width, two longest-string stories, a selected block on the whole page), light and dark at sm, md, lg.
- Why: the coordinator asked for every play in the five touched files and a render of every SPEC state.
- Kind: unspecified
- Where: .atelier/plays.txt, .atelier/render-plan.json
- Verdict:

## A12
- Choice: Rehosted the old bar's Pill plays as four EditorLook stories: WholeControls (page tools, widest status; expectWholeControls plus the pinned end fitting inside the bar and no label overflowing), WholeControlsImage (same walk on the element tools; the chevron-flush check skips the pinned end when the pill has none), PublishFocus (first control ringed in --ground, Publish in --fg) and DisabledFadesLabel (label fades, box stays at opacity 1, no action fires). Dropped as bar-only: Done, ModeMorph, the fixed-top bar placement and the bar shadow stories.
- Why: Critic pass 1, minor finding on stories/FloatingBar.stories.tsx:30.
- Kind: unspecified
- Where: stories/EditorLook.stories.tsx
- Verdict:

## A13
- Choice: SettingsPopover LongestString now takes its title from `stress.title` (71 characters, asserted in the play) instead of `sampleHeader.title`, so the longest-string-settings render covers the Data to cover string. Removed three stale "bar" phrases in app/globals.css comments; the `.editor-bar` class and the rest of the "bar" wording stay, since the pill's class is still that name.
- Why: SPEC Data to cover, and the Critic's optional cleanup.
- Kind: unspecified
- Where: stories/SettingsPopover.stories.tsx, app/globals.css
- Verdict:

## A14
- Choice: Noticed, not done: the pointer menu cancels mousedown (`onMouseDown preventDefault` in PointerMenu.tsx), so opening Settings with a mouse leaves focus where it was, and after Esc closes the popover focus has nowhere to return to (no opener, and the Page-button fallback is not reachable from the menu). The EditPage plays open Settings by focusing it first, as a keyboard does. Component left as it was, since the SPEC keeps the menu's behaviour unchanged.
- Why: three EditPage plays failed at first on this; the behaviour is the pointer menu's own, not the bar's removal.
- Kind: unspecified
- Where: components/editor/PointerMenu.tsx:128, stories/EditPage.stories.tsx
- Verdict:
