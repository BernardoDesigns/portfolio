# Atelier findings: claude/long-gif-upload

## Findings

- 2026-12-28, PR 325: two of five GIFs dropped on a slide show failed on the live site, the two with the most frames, and the words blamed sign-in. The smaller sizes were made from the full size, an animated WebP, which libvips reads whole (4 bytes a pixel) and writes to the temp folder past 100 MB; a Vercel function has 500 MB there. A GIF is read a frame at a time, so the sizes are now made from the file as dropped. No test met it: the tests' animations are a few frames, and the 200 megapixel cap was set from play time, not from what the server can hold. What Atelier should learn: a limit the build sets (200 megapixels) needs one test at the limit on the real platform's terms (disk, memory, time), and a catch-all error line must not name a cause.

- 2026-12-28, PR 325: the first fix for the long recording read the full size a part at a time; the Critic measured that each part is found by reading from the start, so the time grew with the square of the length. What Atelier should learn: when a build changes how much input is accepted, the Critic measures time and memory at the new limit, not at the owner's file.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-28 | An animation was refused past 200 megapixels of frames, "too much to play on a page" (PR 301, the builder's number, Dec 26); the owner's 202 frame screen recording (318 megapixels) was refused and he asked for it to go through. The limit is now what the server can prepare: 600 megapixels as dropped, 250 in the largest smaller size | production, by the owner, uploading | this PR |
