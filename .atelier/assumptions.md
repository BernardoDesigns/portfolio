# Assumptions: pointer menu, PR 1

## A1. Shared pill extracted from FloatingBar
Choice: FloatingBar's strip, chevron hint and pinned end became an exported `Pill`; its text/image/block controls became `ElementTools`; its page controls `PageTools`; Publish `PublishTool`. `Tool`, `Group`, `ANNOUNCE`, `STATUS` are exported. New component (G1: invented, not taken from a manifest).
Why: the SPEC says reuse the bar's tool groups, and the strip script must serve three users. FloatingBar keeps its props and renders the same DOM, so its stories still pass.

## A2. FloatingBar's page-menu anchor reads from its wrapper
Choice: the effect that places the page menu now finds the bar, strip and Page button by selector under the wrapper instead of three refs, because the refs moved into Pill.

## A3. New optional props: none on the agreed signatures
`PointerMenuProps` is derived from `ElementToolsProps` (same names: marks, activeMarks, size, canMoveUp, canMoveDown, disabled) plus the agreed props. No prop was added or renamed. `Pill` takes optional `margin` and `end`.

## A4. Menu placement rule when nothing fits
Choice: under if it fits the window (8px margin) and clears the chip; else over if that fits; else the side with more room, never moved to fit. Hysteresis is not needed: the choice is a pure function of the box.

## A5. Menu keeps 8px from the window edge; chip tools keep 16px
Choice: EDGE 8 for the menu, 16 for the page tools (the chip's own distance).

## A6. Fold and unfold are CSS only
Choice: the folded menu stays mounted (data-folded, visibility hidden after the 320ms pour) so it can fold back; unfold uses `@starting-style`. The first open of a menu that lands over its element unfolds from the top edge, because the side is set by script after the first style. Needs a hand look.

## A7. The menu holds mousedown
Choice: the menu wrapper calls preventDefault on mousedown so the element keeps focus (criterion 1). A layer's own field stops the mousedown, as the link layer and SettingsPopover already do. The kit cannot return focus to the element after Esc (it lives in the canvas iframe): the cms wiring does, on onOutside.

## A8. Esc inside the menu with a layer open
Choice: settingsOpen sends "settings"; any other children send "link". The cms wiring must pass no children when no layer is open (null or false is fine).

## A9. Try again in the page tools
Choice: with status "error" the page tools show Try again beside Publish, as the bar's pinned end did. The SPEC lists no such control; dropping it would lose the retry.

## A10. Chip details
Choice: chip is a pill (`.editor-chip`) holding one `.editor-btn`; error shows the error glyph instead of the dot. Under 768 saved and unpublished look identical (a dot), as the SPEC says. Page tools open above the chip, the page menu and messages above them. An outside press sends "page" first when the page menu is open, then "tools".

## A11. Live regions
Choice: one polite region per component. The menu says its toolbar's name when it opens or its mode changes (not on a move to another element of the same mode). The chip says the status words on change and "Page tools" on open.

## A12. Look items carried from the editor look
- Publish seam: the bar no longer paints Ink under an enabled Publish (the strip, hint cell and pinned group paint it; the pinned end does not while Publish is enabled), so no Ink fringe sits between the fill and the outline. Checked at 4x.
- Focus ring on a pill control: outline-offset -4px, as the held ring.
- First control's selected chip: inset 9px each side (was 2px).

## A13. `.editor-input`
New kit class for a text input outside `.editor-popover`/`.editor-picker`: the popover field look with the 2px corner, 44px high. Added to the existing field rule.

## A14. keys.ts pageButton
`pageButton` also finds the Page button from a layer above the chip (`.editor-chip-wrap`).

## A15. Reduced-motion state has no still of its own
The render harness cannot switch the preference. The ReducedMotion story checks the stylesheet's reduce rules and a Vitest test reads them; the still repeats an open menu.

## A16. Existing site tests updated
tests/site/editor-kit.test.ts: selectors for the shared type rule, the reduced-motion rule, the field rule and the focus-ring allowance changed to match the new CSS. No assertion was weakened.

## A17. Stand-in wiring in the stories
The stories wire PointerMenu and StatusChip with local state (measure, outside press, publish timer). The "block" and "image" targets use the sample Image and Quote blocks.

## Size
Over the cap: 606 counted source lines (106 on main...HEAD, 500 uncommitted: 357 added, 143 removed; much of it is FloatingBar code moved into shared pieces). 800+ total lines. Built to the end of PR 1 before the count was run; handed back with a split proposal.

## Noticed, not done
- FloatingBar still has Done and the top-fixed bar; cms switches over later.
- No dot-variant for saved vs unpublished under 768 (SPEC says dot only).
