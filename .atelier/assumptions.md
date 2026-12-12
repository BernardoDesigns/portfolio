# Assumptions: editor look

## A1: end-control radius is min(var(--editor-radius-bar), 22px)
A 999px corner on the two left (or right) corners of a 44px control scales every radius on it, so the inner 2px corners would shrink to nothing. Capping at 22px (half the 44px target) keeps both. New rules: `.editor-bar .editor-track > :first-child > :first-child`, `.editor-bar .editor-pinned > :last-child`.

## A2: the bar clips with overflow: hidden
`.editor-bar` gets `overflow: hidden` so hover, held and focus shapes and a control scrolling out of the strip never show past the curve. Rings are drawn inside controls, so nothing is cut that was meant to show.

## A3: dividers are absolutely positioned pseudo-elements
`.editor-track > * + *::before` and `.editor-pinned::before`, 1px by 20px, centred. Groups and the pinned end become `position: relative`. No hairline between the status and Publish: Publish's own fill separates them. Dividers take no layout width.

## A4: selected text toggle under the pointer
The spec leaves "on under hover" open beyond "three looks you can tell apart". Chosen: the cell takes the full trade (Poured grey) and the chip turns Ink with Poured grey type. Direction palette lists "a selected text toggle's chip under the pointer" under Ink.

## A5: disabled selected text toggle
A disabled size that matches (Wide) shows its chip as a 1px Poured grey outline with no fill, its label at the disabled 40 percent, as a disabled Publish does, so no control shows a faded fill (changed after Critic finding 5; the palette line names the place).

## A10: chip inset 6px top and bottom, 2px at the sides
AC9 says "inset 6px inside the 44px cell". At 6px all round, a 4 or 5 letter label sat 2px from the chip's edges (Critic finding 4), so the sides are 2px and the label gets about 6px of air. direction.md and the rule's comment say so. Needs Bernardo's OK, since it departs from AC9's literal wording.

## A11: every pressed toggle but the device previews takes the chip
Italic draws a glyph, so a rule keyed on "no svg" missed it (Critic finding 1). Device previews carry `editor-device` and show the filled glyph; every other pressed toggle sits on the chip. New class: `editor-device`.

Verdict: no verdict line given at /wrap (driven from the project thread, run through without stopping); every assumption counts as right.

## A6: filled device glyphs
New in components/icons.tsx: `PhoneFilledGlyph`, `TabletFilledGlyph`, `DesktopFilledGlyph`. The home bar on phone and tablet is an even-odd cut-out, so no second color. No new component, only glyphs beside the outlined ones.

## A7: new classes and tokens (G1 exception)
Tokens: `--editor-radius`, `--editor-radius-bar` (the first two committed in e205900). New class: none. New selectors only, on existing classes.

## A8: stories
`stories/EditorLook.stories.tsx` is new: modes (Page, Text, Image, Block) with the pill and filled-selected plays, SelectedHover, StripScrolled, and layer stories (page menu, settings, link, picker, sign-in). The link layer is a stand-in with the same classes as the layer in lib/puck/chrome.tsx (cms lane, untouched); its text field has no kit class, so it takes no radius from this ticket. Light and dark come from the harness, not story globals, which the harness rejects.

## A9: render plan states
"selected" is the page-mode story (tablet preview filled); the text-mode shot shows the text chips. strip-scrolled equals image-mode at 768 and 1280 because the bar fits there and nothing scrolls.

## Noticed, not done
- The link layer's input in lib/puck/chrome.tsx has no editor class, so it takes no 2px corner or kit styling (cms lane).
- Publish at the pill's right end shows a faint arc at its top right in the 2x shot (selected.light.lg@2x.png), where its fill meets the bar's outline. Not fixed.
