# Assumptions: the edit dot yields (option C)

## A1. One function answers where the dot yields
Choice: the kit exports `yieldsTo(target)` from components/editor/PointerDot.tsx. True over `.editor-surface`, `.editor-frame`, `.editor-add` (the same three the cursor rule already names), over an open field (the focused input, textarea or contenteditable, when the target is inside it), and anywhere inside the selected block. It reads the DOM at call time and keeps no state, so the cms can call it on every pointermove with the event's target.

## A2. "Selected block" is `.editor-block` with a direct `.editor-frame` child
Choice: BlockFrame renders `.editor-frame` only when selected, so `.editor-block:has(> .editor-frame)` in CSS and `closest(".editor-block")?.querySelector(":scope > .editor-frame")` in yieldsTo pick the same block. No new class or attribute. If the frame ever renders unselected, both go wrong together.

## A3. Quiet is a prop and a data attribute, not hidden
Choice: `PointerDot` takes `quiet?: boolean` (default false) and sets `data-quiet` on its root; CSS takes it to opacity 0. The dot keeps following while quiet, so leaving a yield place fades it back in on the pointer with no pour across the page (criterion 2). `hidden` (point null) still means gone at once: off the canvas, on a key press.

## A4. The fade is the pour token, behind no-preference
Choice: `transition: opacity var(--duration-pour) var(--ease-pour)` on `.pointer-dot`, only inside `@media (prefers-reduced-motion: no-preference)`. It is the dot's only transition; movement stays script-driven. Under Reduce motion opacity flips at once.

## A5. Links are not a yield place
Choice: `a[href]` does not make the dot yield. A linked image would otherwise lose the dot unselected, and on the edit canvas a click selects rather than follows the link, so the dot is still the right cue there.

## A6. The cursor rule gains the selected block
Choice: `cursor: none` now skips the selected block and everything in it, and `cursor: auto` gives it back, so the I-beam shows over a selected text block. This takes effect before the cms wires `quiet`, so until then the dot and the real cursor both show over a selected block (the riskiest slice in the SPEC).

## A7. The add-line test no longer reads the pointer dot's CSS
Choice: tests/site/editor-kit.test.ts sliced the stylesheet from the block frame section to the end of the file, so its "no transition" check now caught the dot's fade. The slice ends where the Pointer dot section begins; the dot's own test (tests/site/pointer-dot.test.ts) pins its one transition.

## A8. Quiet states render as one picture
Choice: a yielded dot is opacity 0 and screenshots never draw the OS cursor, so every quiet state renders the same still (the harness flags them pixel-identical). The plays check `data-quiet`, the computed opacity and the spot's computed cursor instead, and the fade is the Storybook hand check.

## A9. The Yield scene uses the real BlockFrame and AddBlockLine
Choice: the story selects the quote with `<BlockFrame selected>` and opens its "+" with `<AddBlockLine open>`, so the plays test the real frame, handle and add line rather than hand-made markup. Under 768px the frame stacks and draws no handle, so YieldOverHandle checks the dot is hidden there.
