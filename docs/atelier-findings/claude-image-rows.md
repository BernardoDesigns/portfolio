# Atelier findings: claude/image-rows

## Findings

- The sketch walked each menu from Settings only. The image tools' Alt text and Upload image open the same menu on a block with no image yet, where the picked row has no name to press and no alt text. Two browser tests caught it in the build, not the walk. Instead: a sketch of a menu lists every way in to it under `Arrives from:` and draws the hardest state for each.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | A slide show's alt text stood under every row, always in view (slide show spec, Dec 26). It is inside the row now, shown when the row is opened | a sketch round, the owner's pick | part of this build |
| 2026-12-30 | A before and after listed its two images twice, order rows and then two file fields (Dec 26). One row each now | a sketch round, the owner's pick | part of this build |
