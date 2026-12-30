# Atelier findings: claude/editor-phone-heights

## Findings

- A size the public page draws only on a phone was kept off the editor's canvas to protect the corner drag, and the owner met it as a bug the same day, on his phone in the editor. Where the page is the editor, a public-only look needs his yes before it ships, or the canvas draws it and the control it would confuse is taken away there.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | A slide show's phone box (PR 358) and an embedded page's phone height (PR 360) were never drawn on the editor's canvas. The canvas now draws both, and a block drawn at its phone size has no height points there | production, by the owner | one small PR |
