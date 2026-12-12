# Assumptions: pointer menu, PR 1, part B2 (stacked on B1, PR #83)

B1 (PR #83) carries the FloatingBar split into shared pieces (Pill, ElementTools, PageTools, PublishTool, Tool, Group, ANNOUNCE, STATUS), the three look fixes and `.editor-input`. Its own log is in `.atelier/archive/20261212T200230Z-claude-pointer-menu-b1/`. This log covers what B2 adds.

## A1. New classes and component (G1 exception)
Choice: new component `components/editor/PointerMenu.tsx` exporting `PointerMenu` and `StatusChip`, built from B1's shared pieces. New classes: `.editor-pointer`, `.editor-chip-wrap`, `.editor-chip`, `.editor-dot`, `.editor-chip-words`. New custom properties: `--bleed` (the shadow's room in the fold clip) and `--room` (the layer's width, set by script). No new token.

## A2. New optional props: none on the agreed signatures
`PointerMenuProps` is derived from `ElementToolsProps` (same names: marks, activeMarks, size, canMoveUp, canMoveDown, disabled) plus the agreed props. No prop was added or renamed.

## A3. Menu placement rule when nothing fits
Choice: under if it fits the window (8px margin) and clears the chip; else over if that fits; else the side with more room, never moved to fit. The choice is a pure function of the box.

## A4. Menu keeps 8px from the window edge; chip tools keep 16px
Choice: EDGE 8 for the menu, 16 for the page tools (the chip's own distance). A layer hung from the menu gets the window less the menu's left edge and 8px (`--room`), so it is never cut at the right edge (Critic finding 2).

## A5. Fold and unfold are CSS only
Choice: the folded menu stays mounted (data-folded, visibility hidden after the 320ms pour) so it can fold back; unfold uses `@starting-style`, with an over-side rule so a first open above the element unfolds from its bottom edge, the element's side (Critic finding 3). This relies on PointerMenu setting data-side in a layout effect before the first paint. Not filmable: needs a hand look.

## A6. The menu holds mousedown
Choice: the menu wrapper calls preventDefault on mousedown so the element keeps focus (criterion 1). A layer's own field stops the mousedown. The kit cannot return focus to the element after Esc or a fold (it lives in the canvas iframe): the cms wiring does, on onOutside.

## A7. Esc inside the menu with a layer open
Choice: settingsOpen sends "settings"; children that render an element send "link". Null, false or an empty fragment count as no layer, so Esc folds the menu (Critic finding 4).

## A8. Try again in the page tools
Choice: with status "error" the page tools show Try again beside Publish, as the bar's pinned end did. Now in criterion 8 on the coordinator's word.

## A9. Chip details
Choice: chip is a pill (`.editor-chip`) holding one `.editor-btn`; error shows the error glyph instead of the dot. Under 768 saved and unpublished look identical (a dot), as the SPEC says. Page tools open above the chip, the page menu and messages above them. An outside press sends "page" first when the page menu is open, then "tools".

## A10. Live regions
Choice: one polite region per component. The menu says its toolbar's name when it opens or its mode changes (not on a move to another element of the same mode). The chip says the status words on change and "Page tools" on open.

## A11. keys.ts pageButton
`pageButton` also finds the Page button from a layer above the chip (`.editor-chip-wrap`).

## A12. Reduced-motion state has no still of its own
The render harness cannot switch the preference. The ReducedMotion story checks the stylesheet's reduce rules and a Vitest test reads them; the still repeats an open menu.

## A13. Existing site tests updated
tests/site/editor-kit.test.ts: selectors for the shared type rule, the reduced-motion rule and the focus-ring rule changed to the `:is(.editor-bar, .editor-chip)` and three-wrapper forms. No assertion was weakened.

## A14. Stand-in wiring in the stories
The stories wire PointerMenu and StatusChip with local state (measure, outside press, publish timer). A text target is measured by its title or paragraph; an image or a block by the whole block, caption or attribution included (Critic finding 1). The cms window must send the whole block's box the same way.

## Size
About 224 counted source lines over B1 (PointerMenu.tsx about 222, keys.ts 2). Under the 350 stop line.

## Noticed, not done
- FloatingBar still has Done and the top-fixed bar; cms switches over later.
- No dot variant for saved vs unpublished under 768 (SPEC says dot only).
- Bold on the case study title shows no change: Anton ships one weight (Critic finding 5). A SPEC question for Bernardo and the cms window.
