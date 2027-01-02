# Findings: claude/preview-in-edit-mode

## Findings

- A test can pin the absence of a feature ("edit mode passes no previews"). When the owner asks for that feature, "the public tests pass unchanged" has to name which tests: the gap test found the pinned one before the build did.
- A rule-counting test (`height: var(--rule-slab)` boxes) counts any box with that height, drawn or not. A hit area that only covers a slab is placed by its top and bottom edges, so it has no height of its own to be counted.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Jan 1, 2027 | Dec 28, 2026: in edit mode the hand comes back over every pathway (`e2e/gate/edit-frame.e2e.ts`). | Over a row of home's index the "Click to open" pill is the pointer and the browser's own is hidden under it. Still one pointer, never none and never two. | The window he asked for rides on that pill, as on the public home. |
| Jan 1, 2027 | Dec 22, 2026: the preview is for public pages only; "in edit mode a press on a row stays plain" and home's editor passes no previews. | Home's editor shows the same pill and window on a hovered row. The phone's dock stays out of edit mode. | Bernardo: "I want the preview window to also show when you hover an index row when in edit mode". |
