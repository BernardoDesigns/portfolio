# Resize height, the kit half

Asked by Bernardo, Dec 17, 2026: a divider's corner points belong on the whole block, not on the rule, and set both its width and the space above and below it. A spacer works the same way, and the S, M and L hidden in Settings go. A block with nothing to set shows no Settings. A Figma prototype is a block like the others.

This replaces criterion 5 of [resize-every-block-site.md](resize-every-block-site.md) (Divider and Spacer take no placement) and criterion 8 of [editor-polish-1.md](editor-polish-1.md) (the divider's 44px band).

## Promises

- The room is the same above and below the rule. Until now a small or medium divider had more below it on a wide screen (48 above and 90 below at 1440), because a grid's row gap can't be taken back past the row's own height. The gap is now each block's top margin. No published study has a divider.
- One way to size a block: its corner points.
- A prototype is never cut off, whatever shape its box is.

## Acceptance criteria

- [ ] 1. `Divider` takes `space` (px above and below the rule, each) and `placement`. Its box is the space, the 6px rule and the space, in place of the block gap, so it runs from the block above to the block below, and the frame is drawn around all of it.
- [ ] 2. `Spacer` takes `height` (px) and `placement`.
- [ ] 3. `BlockFrame` takes `height` (a range from `components/editor/heights.ts`) and `onResizeHeight(height, width)`. With them the four points also go up and down: a bottom point grows the block downward, a top point grows it as it goes up. Without them nothing changes.
- [ ] 4. A drag sets a height once it has travelled 8px up or down, so a sideways drag never nudges one. Heights land on steps of 8px (a divider's space too, so its box moves by 16) and stay in range: 32 to 240px for a divider's space (under that its box would be shorter than the page's own gap), 8 to 240px for a spacer, 160 to 1200px for an embed.
- [ ] 5. Up and Down on a focused point step the height, and a screen reader hears it: "64 pixels above and below", "64 pixels tall".
- [ ] 6. Under 768px these blocks keep their points, for the height alone. No other block has any there.
- [ ] 7. However low the block is, each point's dot takes its own press, and an unselected divider or spacer takes a press on a band at least 44px tall.
- [ ] 8. `Embed` takes `src`, `title`, `aspect`, `caption` and `placement`. The iframe fills the box, is sandboxed with no right to leave the page, loads late and can go full screen. With no `src` it is a dashed slot: "Paste a Figma link in Settings".
- [ ] 9. On the canvas an embed is picked, moved and sized like any block and the prototype takes no press. It plays in Preview and on the page.
- [ ] 10. `without={["settings"]}` on the pointer menu leaves Settings and its divider out of the block tools. The menu opens on the arrows.

## Every block (added Dec 17, 2026)

Bernardo: "for all blocks lets make sure all corner points let you adjust width and height". Criterion 6's "no other block has any there" no longer holds.

- [ ] 11. `Image`, `Video` and `BeforeAfter` take `shape` (width over height, 0.1 to 10). The media box takes that shape at every width and the picture fills it, cropped from the middle, never stretched. Without it they render as before. The caption and labels stay outside it.
- [ ] 12. A loop covers its box like its poster. A player keeps the whole video and its controls, with bars where the shape differs.
- [ ] 13. At the step nearest the picture's own height `shapeOf(height, width, own)` gives nothing, so the whole picture comes back.
- [ ] 14. `RichText` and `SectionHeading` take `minHeight` in px: room under the words. Asked for a height the words already reach, the frame reports 0, and the block stores nothing.

## Why a prototype is not cut off

Figma's `scaling=contain` fits the whole prototype frame inside the iframe and fits it again when the iframe changes size. Checked Dec 17, 2026 on Figma's own example at 1200 by 800, 600 by 400, 300 by 700 and 1200 by 300. `fit-width` is the mode that crops.

## For the cms window

- Schema, migration, allowlist, the address built from the pasted link, `RESIZABLE`, the picker's "Figma embed" and the wiring of `height`, `onResizeHeight` and `without`.
- One pointer move can call `onResize` and then `onResizeHeight` at once: read the block fresh in each.
