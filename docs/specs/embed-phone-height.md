# An embedded page's height on a phone

Gaps: 0

Bernardo, Dec 30, 2026 (an iPhone screenshot of Humble Bundle, his Featured Bundle Engine cut off under its first rows): "found a new bug on mobile link embeds, we need the height to match the desktop height somehow or is there a better way?"

## Why it was cut

An Embed block's box has one shape, set on a desktop (16 to 9 on that study). On a phone every block is the page's width, so the box was 343 x 193. The page inside lays itself out for the width it is given: at 343px it stacks, needs far more than 193px, and the box cut it.

## What it does now

On the public page, in a window under 700px wide that is taller than it is wide, an Embed block that frames a plain page (any https page that is not Figma's and not a listed widget):

- is at least as tall as its box stands on a wide desktop: its columns of the 1280px content frame, over its shape. Ten columns at 16 to 9 is 600px. A block with no stored columns counts its own ten, and an edge to edge block all twelve.
- is never made taller by this than 85% of the window's height as it is with the browser's bars showing (`85svh`; `85vh` where a browser has no `svh`), so the box does not change as the bars come and go.
- keeps its own shape when that is already taller (a tall phone demo in a narrow column).
- stays the page's width. The page inside scrolls in the box when it needs more.

Nothing changes for a Figma prototype (Figma fits the whole prototype inside any box), a Figma Make card (a poster until pressed), a listed widget (it sets its own height), any embed from 700px up or in a window wider than it is tall.

## The editor

Changed Dec 30, 2026, on his words from his phone in the editor ("It's still showing the old way.. could it be because the site is in edit mode?", then "yes i want both in edit mode too"): the canvas draws the same phone height as the public page, in a canvas under 700px wide that is taller than it is wide, his phone or the editor's phone preview.

In such a canvas the frame of every Embed block that frames a plain page has no height to set, whichever height wins there (its phone height, the 85% stop, or its own taller shape): no corner points, and no arrow keys for a height. The same holds for a slide show that carries a phone box. A drag there would read the phone's box and store it as the one shape every screen draws. The height is set on a wider canvas, where the points come back and the stored shape is as it was. Selecting, moving, Settings and the caption are as before. Nothing on the block says why the points are gone.

The canvas is as tall as the window with the browser's bars as they are at that moment, so where the 85% stop holds, the box in the editor can be a little taller than on the public page and can move as the bars come and go.

Tested in a browser for an Embed only. The slide show's half is held by unit tests of its markup and by the same rule in the frame.

## Measured

A browser with no bars, on a local build of his published studies:

| Study | Window | Box before | Box after |
| --- | --- | --- | --- |
| Humble Bundle (two embeds, 16 to 9, ten columns) | 390 x 844 | 343 x 193 | 343 x 600 |
| the same | 390 x 664 | 343 x 193 | 343 x 564 |
| the same | 700 x 900 and 1472 x 900 | 616 x 347, 1067 x 600 | the same |
| Don't Flip the Switch (one embed, a phone's shape, four columns) | 390 x 844 | 343 x 611 | 343 x 717 |
| the same | 390 x 664 | 343 x 611 | the same |

No page scrolls sideways at any of them. At 390 x 844 the Featured Bundle Engine shows its whole banner and the start of its controls.

## Gestures

None new. The page inside the box takes the finger as before: a swipe that starts on it scrolls it, not the study.

## Not covered

- The better way he asked about, weighed and not built: drawing the page at its desktop width and shrinking it to fit would show the desktop layout whole, with type and buttons a third of their size and too small to press. Matching the desktop's height keeps the page's own phone layout at a size a finger can use.
- A page taller than the box still scrolls inside it. Only a page that reports its own height can be shown whole, and only a listed widget does.
- There is no setting for the phone's height: it follows the desktop box.
- A tall box of a page that scrolls takes the finger: where the stop holds it, about 15% of the screen and the caption are left to scroll the study from. Owed to his iPhone.
- An upright window of 700 to 767px (a small tablet) still stacks its blocks and keeps the desktop's shape: 616 x 347 at 700 x 900. 700px is the stylesheet's phone width, the slide show's too; he asked about the phone.
