# Atelier findings: claude/edge-to-edge-blocks

## Findings

- Two editor parts were built to stand on one spot and nothing read them together. A block's bottom points and the add line under it met once a block was as wide as the window: the line covered the points and took their presses. Unit tests and two Critic reads passed it; the browser test's drag of a bottom point caught it. When a block's box changes size or place, press every control that stands on its edge in a browser test, not only the one the change is about.
- A fix reached for `z-index` and a guard test refused it (a point carries no z-index, so the bar stays above). The guard was right and the fix changed to moving the line. A guard that names its reason saves the next Builder a wrong fix.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | No block left the 12 columns (the content frame, set with the resize work, and guarded by a test that no block carries a side margin). A block that carries pictures can now reach both edges of the window | production, by the owner | one PR |
