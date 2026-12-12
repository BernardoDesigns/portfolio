# Assumptions: the editor's selected and hover look

## A1. Weight 700, not 800 (spec decision)
Choice: a pressed label is 700. `app/fonts/index.ts` declares JetBrains Mono 400 to 700, so 800 would clamp to 700 anyway; widening the range is a fonts change outside this ticket. In the loaded font 400 and 700 have the same advance (Wide is 51.6px at both, 14px), so nothing moves.

## A2. 62 percent, not 60 (criterion 2's own fallback)
Choice: the element menus' resting type is 62 percent. 60 percent gives 5.30:1 in light (Poured grey on Ink) but 4.36:1 in dark (Ink on Poured grey). 61 gives 4.49:1, 62 gives 4.63:1. tests/site/editor-kit.test.ts computes both themes from the two token values.

## A3. How the bar knows it holds element tools
Choice: FloatingBar's Pill sets `data-tools="page"` when its label is ANNOUNCE.page ("Page tools"), else `data-tools="element"`. That covers the bar's text, image and block modes and the pointer menu's tools; the bar's page mode and the status chip's tools stay undimmed. No new prop.

## A4. The underscore hangs from a label span (Critic finding 3)
Choice: Tool wraps its label in `<span class="editor-label">` (and the status chip wraps its dot and words in one), a 20px tall inline-flex band centred in the cell. The rule is that span's `::after`: absolute, 2px (--rule-outline), 3px under the band, full span width, scaleX 0 to 1 from the centre over --duration-pour on --ease-pour. So it is the label's width on every control, B and Italic included. On the chip at 768 and up the label is the dot and the words together, so the rule runs under both. The 20px band and 3px drop are hand numbers, not tokens. New class `.editor-label`; the earlier `--pad` custom property is gone.

## A4b. A pressed Italic is heavier by stroke (Critic finding 2)
Choice: weight can't reach a drawn glyph, so a pressed non-device glyph's stroke goes from 1.5 to 2.5 units, the glyph's version of 700. Device previews keep their filled glyph.

## A5. Scope of "every bar, menu or chip control"
Choice: the pills only (.editor-bar, .editor-chip). The page menu's rows, the block picker and the settings popover keep their traded fill under the pointer, per the spec's out of scope. Publish (.editor-fill) keeps its fill trade under the pointer and takes no underscore, so the one filled control has one hover cue.

## A6. Hover brings the label to full strength
Choice: under hover the label's color is var(--ground), the bar's type color, so a 62 percent control comes up to 100 on hover. A pressed control is already 100.

## A7. Focus ring stays Poured grey under the pointer
Choice: the rule that turned the ring Ink on a hovered control now applies only to the page menu's rows (which still fill). On the pills, with no fill under the pointer, the ring stays --ground (criterion 6).

## A8. The chip-first inset rule goes
Choice: `.editor-bar .editor-track > :first-child > :first-child[aria-pressed]::before { inset-inline: 9px }` was only for the chip clearing the pill's curve. With no chip it is removed, with its test.
