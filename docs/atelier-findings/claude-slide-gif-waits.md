# Atelier findings: claude/slide-gif-waits

## Findings

- 2026-12-28, PR 328: a browser starts an animated image over only when nothing else holds its file. A file fetched ahead into an image object, the same GIF on two slides, or a copy of it elsewhere on the page keeps it running. What Atelier should learn: a test of "starts over" lets the file be the clock (a last frame of a minute), never the wall clock.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-28 | An animation plays as it loads, wherever it is (PR 301, Dec 26); in a slide show every GIF played at once behind the one on show, so a recording was half over when its slide came up. In a slide show an animation now waits on its first frame until its slide is shown | production, by the owner, using his own slide show | one small PR |
