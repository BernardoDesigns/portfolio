# Atelier findings: claude/pink-links

## Findings

- 2026-12-29, pink links: five test files cut their section of `app/globals.css` at the next section's header, so a new section put before "Case study blocks" landed inside three other sections' tests (progress line, photography, header anchor). What Atelier should learn: when a build adds a section to the stylesheet, search the tests for the header it is placed in front of before running them.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | `docs/direction.md`: Marking pink was only the editor's, and no hue stood on the public site. Bernardo picked pink words for links in a study's text, in the Publish pink in both themes, knowing it is 2.4:1 on the light ground. | His pick from the sketch, before the build | The direction's pink line and Never line, one test of each |
