# Atelier findings

## Findings

- 2026-12-18, sketch first: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
- 2026-12-18, sketch first: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.
- 2026-12-18, quick fix: the text tools replaced the block's tools whenever the caret was in a text block, and every click in a text block puts the caret there, so a pointer could never reach Delete. Instead: when one mode's tools replace another's, check that every action of the replaced set is still reachable with a pointer alone.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
| 2026-12-18 14:23 | Text bar's block tools: built all four (move up, move down, Duplicate, Delete), the owner picked A, Duplicate and Delete only | branch, before any PR | 5 minutes, one trim commit |
