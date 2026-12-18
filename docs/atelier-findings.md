# Atelier findings

## Findings

- 2026-12-18, sketch first: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
- 2026-12-18, sketch first: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.
- 2026-12-18, quick fix: the text tools replaced the block's tools whenever the caret was in a text block, and every click in a text block puts the caret there, so a pointer could never reach Delete. Instead: when one mode's tools replace another's, check that every action of the replaced set is still reachable with a pointer alone.
- 2026-12-18, quick fix: the back to top dot called the global scrollTo, and in the editor's canvas (a frame rendered from the host page) the global window is the host's, so a press scrolled nothing. Instead: a component that can be drawn inside the editor's canvas reads its window from its own element (ownerDocument.defaultView), never the global.
- 2026-12-18, quick fix: the header's summary sat on columns 2 to 9 but a 75 character cap ended its lines sooner, so the editor's outline showed room the words never used. Instead: an element takes its width from one source; a cap narrower than the columns it is placed on makes the outline lie.
- 2026-12-18, quick fix: a screenshot of capped text was read as a body text block, and the fix changed every public text block before anyone asked which element it was. Instead: name the element back to the owner, from the page it is on, before changing a rule that reaches public pages.
- 2026-12-18, quick fix: Duplicate and Delete were added to the text bar for text blocks, and showed in the header's summary too, which is text but no block, so both buttons were dead there. Instead: when a tool joins a mode, list every place that mode shows and check the tool can act in each; where it can't, it is not drawn.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
| 2026-12-18 15:43 | Capped text: fixed body text blocks (36cb30d), the owner meant the header's summary and picked fill columns 2 to 9 | branch, before any PR | 20 minutes, one revert, one wrong report to the owner |
| 2026-12-18 14:23 | Text bar's block tools: built all four (move up, move down, Duplicate, Delete), the owner picked A, Duplicate and Delete only | branch, before any PR | 5 minutes, one trim commit |
