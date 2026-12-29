# Atelier findings: claude/underline-wider-text

## Findings

- A changed default was tested where it was written and not where it was read. The Builder changed a new text block's columns, ran the tests near the change, and went to the Critic: two older browser tests still expected the old columns, and only the Critic's reading found them. When a default changes, search the browser tests for the old value before the Critic step, or run the whole gate first.
- Puck draws a stored block with `{ ...defaultProps, ...props }`, so a new block's starting values also change how a stored block with that value missing looks on the canvas, while the public page is untouched. A change to `lib/puck/new-blocks.ts` should name the stored blocks it redraws.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | A new text block started on columns 3 to 9 (seven columns, set with the resize work). It starts on 3 to 10 now, where the owner had dragged nearly every text block himself | production, by the owner | part of one PR |
