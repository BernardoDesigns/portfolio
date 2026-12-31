# Atelier findings: claude/share-card

## Findings

- 2026-12-30, the share card: his pick came as "I like opt 4 print, but I want the top bar to extend the width of my name ...". `parse-kill-lines.sh` answered "the pick of opt-4 has no reason", because the option's label sits between "opt 4" and "but". The round has no `kill-lines.md`, so `sketch-check.py` cannot close. Second round in a row (see `claude-page-arrival-pour.md`). What Atelier should learn: a pick that names its option and then lists changes is a pick with reasons.
- 2026-12-30, the same card: the fingerprint was placed by its box, and the file has air around the ink, so it sat 16px from the name and 84px from the edge at the card's scale. Bernardo saw it after he had said ship. What Atelier should learn: a mark placed in a room is centered by its ink, measured from the pixels, before the owner is shown the sheet.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | The picture was a PNG of about 990 KB; it is a JPEG of about 230 KB | The gap test, before the pull request | One render and three test edits |
