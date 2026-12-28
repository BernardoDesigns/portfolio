# Atelier findings: claude/slide-gif-waits

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-28 | An animation plays as it loads, wherever it is (PR 301, Dec 26); in a slide show every GIF played at once behind the one on show, so a recording was half over when its slide came up. In a slide show an animation now waits on its first frame until its slide is shown | production, by the owner, using his own slide show | one small PR |
