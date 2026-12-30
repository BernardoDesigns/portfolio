# Image lightbox

Site lane, sketch first. Bernardo, Dec 28, 2026: "in any image or slide show block I want a magnifying glass when you are over the images and it opens a light box that lets you see it larger and has zoom controls". Sketch: `ux-polish/lightbox/` in the project files. His pick from it: the lightbox "Grows in place", the mouse pointer "Click to enlarge".

## What it is

- On a public case study page, an image block and a slide show block open larger over the page.
- The page's ground (with its grain and seams) comes up over the page as tracing paper: 88% of the ground color with a 6px blur of the page under it, the draft sheet's values, in both themes (Bernardo, Dec 30, 2026; before that it was opaque). It comes up over the page and the image grows from where it sits to the middle of the window. Closing sends it back to its seat.
- Open, the image is at 1×: whole inside the window and never above its own pixels. Zoom is three steps, 1×, 2× and 4×. Since Dec 29, 2026 the zoom stops at the file's own pixels, so the last step is the image's own and a small file has fewer steps or none (docs/specs/phone-editor-fixes.md).

## Where it is not

| Place | Why |
| --- | --- |
| An image block with a link | It keeps its link |
| An empty image slot, a slide show with no slide | Nothing to show |
| Edit mode (canvas and frames) | A click there selects the block |
| Video, before and after, the photography page | Not asked for |
| Without script | The figure is what it was: the button is `display: none` until the lightbox is mounted |

## Parts

- `components/blocks/ZoomOpen.tsx`: the magnifier button, the last child of a figure that opens. `Image.tsx` and `SlideShow.tsx` render it on the server (not editing, a file, no link; a show with a slide). Nothing is added to a block from script: the study's segment can hydrate after the layout's effect.
- `components/case/Lightbox.tsx`: one `<dialog>` mounted by `app/(site)/work/[slug]/layout.tsx`. It sets `data-zoom` on the root while mounted and listens on the document. `showModal()` gives the focus trap and Escape; `data-lightbox` on the root stops the page scrolling.
- `components/case/lightbox.ts`: the arithmetic, no DOM (fit, limits, zoom on a point, steps, the seat, the pill's words).
- `app/globals.css`, section "Lightbox".

## Ways in and out

| Input | Opens | Zooms | Moves | Closes |
| --- | --- | --- | --- | --- |
| Mouse | Click on the image (the pill says "Click to enlarge") | The row of steps (1×, 2×, 4× where the file has the pixels); the +, - and 0 keys; Ctrl or Command with the wheel. A click on the open image does nothing and the pill says nothing there (Bernardo, Dec 29, 2026: "click to zoom should only be on mobile surfaces"); the pointer is a grab hand on a zoomed image | Drag when larger; the wheel scrolls a zoomed image (Shift for sideways where the browser does that) | Close, Escape, a press on the ground |
| Trackpad | Same | Pinch (Chrome and Firefox send a wheel with ctrl, Safari its own gesture events) | Drag, or two fingers swiping (Bernardo, Dec 29, 2026: "zoom works but pan does not when a user has zoomed in"; the swipe used to zoom, and so did the plain wheel, which sends the same event: `wheelMove` in `components/case/lightbox.ts`). At fit a swipe or the wheel does nothing. A Magic Mouse swipes | Same |
| Touch | Tap on the image or on the 44px magnifier in its top right corner | Double tap walks the steps; pinch; the row of steps | Drag when larger | Close, a tap on the ground |
| Keyboard | Tab to the magnifier, Enter or Space | + and - one step, 0 to fit | Arrows when larger | Escape, Close |

- Focus goes to Close on opening. On closing it goes back to the magnifier when the keyboard opened it, and to where it was when a mouse or a finger did.
- A slide show opens on the slide that was showing, keeps its arrows and count, turns with the arrows, the left and right keys at 1× and a sideways swipe at 1×, and on closing the page's show is on the slide the lightbox ended on.

## Files and loading

- It shows the file the page already has, at once, then trades up to the image's largest file when that has decoded.
- An animated slide that waits its turn on the page (`source[data-waits]`, set by `SlideShowBox`) plays in the lightbox when it is the slide on show there, and not before: only the slide on show is loaded. Under reduced motion every animation stays on its still. The lightbox reads those marks and never writes them.
- On closing the big image's `src` is removed, so no copy keeps an animation running.

## Motion

- 320ms on the pour's curve for opening, closing and a zoom step. A drag, a wheel and a pinch follow the hand.
- Reduced motion: no glide and no fade.

## States

| State | What is seen |
| --- | --- |
| Small file (smaller than the window) | Its own size at 1×, not blown up; no zoom, since Dec 29, 2026 (it was: 2× and 4× still zoom) |
| Larger file slow or missing | The file the page had stays |
| Zoom between two steps (pinch, Ctrl or Command with the wheel) | No step is filled |
| Window resized while open | The view is held inside its limits again |

## Tests

- `tests/site/lightbox.test.ts`: the arithmetic, where the magnifier is and is not, the styles.
- `e2e/gate/lightbox.e2e.ts`: mouse, keyboard and phone, on a sample's public page.

## Out of scope

The browser's Back button closing it. Zoom past 4×. A share or download control. The photography page.
