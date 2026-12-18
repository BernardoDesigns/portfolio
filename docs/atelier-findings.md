# Atelier findings

## Findings

- 2026-12-18, sketch first: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
- 2026-12-18, sketch first: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.
- 2026-12-18, quick fix: the text tools replaced the block's tools whenever the caret was in a text block, and every click in a text block puts the caret there, so a pointer could never reach Delete. Instead: when one mode's tools replace another's, check that every action of the replaced set is still reachable with a pointer alone.
- 2026-12-18, quick fix: the back to top dot called the global scrollTo, and in the editor's canvas (a frame rendered from the host page) the global window is the host's, so a press scrolled nothing. Instead: a component that can be drawn inside the editor's canvas reads its window from its own element (ownerDocument.defaultView), never the global.
- 2026-12-18, quick fix: a text block on its default columns kept a 75 character cap on its lines, while the editor's frame showed the full columns, so the words stopped short of a box that looked empty. Instead: whatever box the editor draws around a block is the room its content gets; a narrower limit inside it needs a visible edge or has to go.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
| 2026-12-18 14:23 | Text bar's block tools: built all four (move up, move down, Duplicate, Delete), the owner picked A, Duplicate and Delete only | branch, before any PR | 5 minutes, one trim commit |
