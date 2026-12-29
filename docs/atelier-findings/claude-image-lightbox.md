# Atelier findings: claude/image-lightbox

## Findings

- 2026-12-28, the lightbox build: the first build added the magnifier button to each figure from the layout's effect. Case study pages then threw React error 418: the study's own segment can hydrate after the layout's effect has run, so script had changed markup React had not met yet. The unit tests and the first browser run passed; only a console listener showed it. The button is now in the server's markup and the stylesheet hides it until the lightbox is mounted. What Atelier should learn: a component mounted in a layout never adds to or marks the page's own elements from script, and every browser test of a public page fails on a console error.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
