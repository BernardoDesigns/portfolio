# Atelier findings: claude/bar-follows-image-drop

## Findings

- A browser test that pressed a menu action straight after typing found a fault that is on main: type in a block's field, press Duplicate or Delete inside a quarter second, then Undo, and the page goes back many steps, to the study as it opened (Redo brings it forward again). Every earlier test waited or clicked elsewhere first, so none saw it. Instead: a test of a menu action runs it once with no wait after typing, and a failure there is a fault to fix, not a wait to add. Not fixed here: it is Puck's own delayed history step, and wants a build of its own.
- "Sometimes" in a bug report meant a state, not chance: the menu's box came from something no longer on the page. Instead: for a "sometimes" placement bug, list what the place is read from and ask what each reads as when it is gone, moved or on another block, before trying to reproduce by hand.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | Duplicate from a field left the caret in the original (Dec 28, every block's menu copies it). The text is let go now and the copy holds the menu | the owner's bug report | part of this build |
