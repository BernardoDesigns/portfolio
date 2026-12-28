# Atelier findings: claude/long-gif-upload

## Findings

- 2026-12-28, PR 325: two of five GIFs dropped on a slide show failed on the live site, the two with the most frames, and the words blamed sign-in. libvips writes a resized animation's frames to the temp folder past 100 MB, and a Vercel function has 500 MB there; the frames of 90 at 1440 by 946 came to 630 MB. No test met it: the tests' animations are a few frames, and the 200 megapixel cap was set from play time, not from what the server can hold. What Atelier should learn: a limit the build sets (200 megapixels) needs one test at the limit on the real platform's terms (disk, memory, time), and a catch-all error line must not name a cause.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-28 | An animation was refused past 200 megapixels of frames, "too much to play on a page" (PR 301, the builder's number, Dec 26); the owner's 202 frame screen recording (318 megapixels) was refused and he asked for it to go through. The limit is now what the server can prepare: 600 megapixels as dropped, 250 in the largest smaller size | production, by the owner, uploading | this PR |
