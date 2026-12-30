# Atelier findings: claude/bar-follows-image-drop

## Findings

- A browser test that pressed Undo straight after a change went back many steps, and for a while read as a fault in the editor. It is Puck's own history: a step is written a quarter second after the change, changes made sooner than that share one step, and an Undo pressed before the step is written goes back from the step before. A test presses faster than any hand, so every block it added had become one step. A person can meet the shared step too: type, press a block action inside a quarter second, then Undo, and the typing goes with the action. Instead: a test that presses Undo waits on both sides of the change it undoes, before it so the change is a step of its own and after it so the step is written (400 ms each, with the reason beside it), and a build that leans on Undo reads `createHistorySlice` in Puck before calling a surprise there a fault.
- "Sometimes" in a bug report meant a state, not chance: the menu's box came from something no longer on the page. Instead: for a "sometimes" placement bug, list what the place is read from and ask what each reads as when it is gone, moved or on another block, before trying to reproduce by hand.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | Duplicate from a field left the caret in the original (Dec 28, every block's menu copies it). The text is let go now and the copy holds the menu | the owner's bug report | part of this build |
