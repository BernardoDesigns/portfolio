# A slide show's box on a phone

Bernardo, Dec 30, 2026 (an iPhone screenshot of Don't Flip the Switch, a tall phone screen a third of the page's width): "is there anything we can do about the slideshow contents showing up so small on mobile?" Then: "no sketch needed let's build it".

## Why it was small

A slide show's box has one shape, set on a desktop (the first image's, or the one he dragged it to). On a phone every block is the page's width, so a wide box becomes a short strip, and each image is fitted whole inside it. A tall image in a short strip is narrow: 107px of a 343px page on Don't Flip the Switch.

## What it does now

Under 700px, where every block is the page's width:

- When every image in the show is taller than the box, the box takes the shape of the widest of them. The images fill the page's width, or close to it.
- The box is never taller than three quarters of the screen. Where that stops it, the box keeps the full width and the image is centered in it.
- A show with one image as wide as its box, or wider, keeps its shape. A box as tall as the tallest image would leave the wide ones with empty bands above and below.
- A show holding an image whose size is not known keeps its shape.
- From 700px up nothing changes.

| Study | Box at 390px, before | After | First image, before | After |
| --- | --- | --- | --- | --- |
| Don't Flip the Switch | 343 x 199 | 343 x 606 | 113 wide | 343 wide |
| Digital Dividend | 343 x 238 | 343 x 499 | 164 wide | 343 wide |
| Atelier (wide and tall images mixed, three shows) | as stored | the same | | |

Measured in a browser on a local build of his published studies. On a screen 844px tall the three quarters stop is 633px; at 699px wide Don't Flip the Switch's box is 615 x 633 with the image 358 wide inside it.

## Gestures

None new. The show is swiped, its arrows pressed and its image opened as before. In the editor the box's corner is still dragged to set its shape.

## Not covered

- On a phone, a box he drags shorter than its images does not get shorter there: the images' shape wins. The desktop shape is the one the handle sets.
- The editor's canvas follows the same rule at a phone's width, so the box he sees there is the phone's.
- A show that mixes wide and tall images is as small as before on a phone (Atelier's 878 x 1088 slide beside a 2560 x 1424 one).
- The box's height changes at 700px, so a phone turned on its side past that width shows the desktop box.
