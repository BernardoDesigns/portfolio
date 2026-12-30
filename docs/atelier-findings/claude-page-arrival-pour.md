# Atelier findings: claude/page-arrival-pour

## Findings

- 2026-12-30, the board pour: the sketch's "Today" was built from reading the stylesheet's `--case-wait: 340ms` as a wait after the drain. It is counted from the moment the page starts to change, so the sketch put the headline 320ms late and Bernardo tuned the pour against a longer bare beat than the site has. Filming the real page caught it, after his pick. What Atelier should learn: an interactive sketch that claims "as today" for a timing films the running build first and sets its clock from the film, not from the stylesheet.
- 2026-12-30, the same round: his pick came as "I like the board pour direction alot but..." and then "I like these settings, let's build it", with a picture of the sketch's controls. `parse-kill-lines.sh` reads neither, so the round has no `kill-lines.md` and `sketch-check.py` cannot close. What Atelier should learn: a pick that names its option by its label on the sheet, or by a picture of its settings, should be recordable without asking the owner to say it again.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
