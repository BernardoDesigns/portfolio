# Atelier findings: claude/pour-in-edit-mode

## Findings

- A motion built for the public page is looked at in edit mode first, because the owner lives there. The pour's build wrote "edit mode" under "Where it does not run" without asking, though an earlier decision of his (Dec 27) says a study opened in edit mode opens as the public one does. He met a hard cut and took it for a bug. A build that adds motion to a page the editor also draws says, before it opens, what the editor will do, and asks when it differs.
- Two listeners on one document hear a click in the order they were added. The editor's rows read the place of the press from inside React's handler, which is on the document and was added first, so a document listener of ours was always one press late. A value another handler reads in the same click is written from the window's capture listener.
- A canvas in an iframe can be asked to animate before it has its stylesheet. The boards had no places yet, every middle was equal, and the pour ran left to right whatever was pressed. Geometry read from a canvas waits until a rule of its own stylesheet shows on the element.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | The board pour was the public page's only (pull request 354, the builder's own pick, written into `docs/direction.md`). Bernardo: "yes i want both in edit mode too". A study opened from a row in edit mode pours too. | His look at the editor, two hours after 354 merged | One component reworked to pour in any document, the press carried across the load, one rule, the direction's line, the spec's section |
