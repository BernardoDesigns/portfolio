# A slide show's box on a phone

Gaps: 0

Bernardo, Dec 30, 2026 (an iPhone screenshot of Don't Flip the Switch, a tall phone screen a third of the page's width): "is there anything we can do about the slideshow contents showing up so small on mobile?" Then: "no sketch needed let's build it".

## Why it was small

A slide show's box has one shape, set on a desktop (the first image's, or the one he dragged it to). On a phone every block is the page's width, so a wide box becomes a short strip, and each image is fitted whole inside it. A tall image in a short strip is narrow: 113px of a 343px page on Don't Flip the Switch.

## What it does now

On the public page, in a window under 700px wide (the width where every block becomes the page's width) that is taller than it is wide:

- When every image in the show is taller than the box, the box takes the shape of the widest of them. Call this a phone box.
- A phone box is never taller than 85% of the window's height as it is with the browser's bars showing (`85svh`; `85vh` where a browser has no `svh`). It does not change height as the bars come and go on a scroll. Where the stop holds it, the box keeps the full width and each image is centered in it.
- Every other show is untouched under 700px, its height included: a show with one image as wide as its box or wider (a taller box would leave that image with empty bands above and below), a show holding an image whose size is not known, a box already taller than its images.
- From 700px up, and in any window wider than it is tall, nothing changes for any show.

## The editor

Changed Dec 30, 2026, on his words ("yes i want both in edit mode too"): the editor's canvas draws the phone box too, in a canvas under 700px wide that is taller than it is wide, his phone or the editor's phone preview. While a show is drawn in its phone box its frame has no height to set, so the phone's shape is never stored as the one shape. The box's shape is set on a wider canvas, as before. The rest is in `docs/specs/embed-phone-height.md`, "The editor".

## Measured

A browser with no bars, 390 x 844, on a local build of his published studies:

| Study | Box before | Box after | An image, before | After |
| --- | --- | --- | --- | --- |
| Don't Flip the Switch | 343 x 199 | 343 x 606 | 113 wide | 343 wide |
| Digital Dividend | 343 x 238 | 343 x 499 | 164 wide | 343 wide |
| Atelier (wide and tall images mixed, three shows) | as stored | the same | the same | the same |

On an iPhone the bars take room: where Safari leaves about 664px, the stop is about 564px, and Don't Flip the Switch's screens are about 319px wide of 343.

## Gestures

None new. The show is swiped, its arrows pressed where a mouse is, and its image opened as before. In the editor the box's corner is dragged to set its shape as before, on a canvas wider than a phone.

## Not covered

- A show that mixes wide and tall images is as small as before on a phone (Atelier's 878 x 1088 slide beside a 2560 x 1424 one).
- A phone turned on its side shows the desktop box. There the stop would make a phone box shorter than the desktop's (measured at 667 x 375).
- There is no setting for the phone box: it follows the images.
