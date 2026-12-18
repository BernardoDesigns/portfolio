# Atelier findings

## Findings

- 2026-12-18, sketch first: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
- 2026-12-18, sketch first: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.

## Reversals

| When | What flipped | Caught at | Cost |
|---|---|---|---|
