# Findings: claude/stray-drag-height

## Findings

- A pointer move with the button down is not a drag of the thing it is over. `BlockFrame`'s corner points and handle acted on `event.buttons === 1` alone, so a drag begun elsewhere (words selected to the end of a text block) that crossed a point was read as a press on it, measured from a press that never happened, and the block grew to wherever the pointer was. A move handler needs its own "I was pressed" mark, set on pointer down and cleared on up, cancel and lost capture. Worth a line on the Critic's list for any drag built by hand.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
