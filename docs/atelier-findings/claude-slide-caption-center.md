# Atelier findings: claude/slide-caption-center

## Findings

- A block's field was reachable three ways (a tool, a box in Settings, typed in place on one block type) and the owner could not find the one in place because the Settings box covered it. When a new block type introduces a better way to edit a field, the same pull request should say whether the older blocks follow, so one field has one way in.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | An image's and an embed's caption was typed in the Settings box, opened by a Caption tool (Dec 14 to 16), while a slide's was typed under it (PR 296, Dec 26). Every caption is typed under its block now, and the Settings field and the tool are gone | production, by the owner | one PR |
