# Headings in text on a phone

Gaps: 0

Bernardo, Dec 30, 2026 (an iPhone screenshot of his Atelier study): "on mobile you get not text size difference between H2 and H3 headers and there should be". His pick from the sketch round (`docs/sketches/heading-sizes/`): "let's not change the section title size for mobile and only reduce the size for H3 in text", then "split the difference with H3 being 26px".

## Why they matched

A section title is `--type-section`, `clamp(36px, 5vw, 64px)`: under 720px it sits on its 36px floor. An H2 typed in text is set at the same size, and an H3 is a fixed 36px. So under 720px all three were 36px.

## What it does now

| Heading | Under 720px | From 720px up |
| --- | --- | --- |
| Section title (the Section heading block) | 36px, as before | 5vw up to 64px, as before |
| H2 typed in text | 31px | a section title's size, as before |
| H3 typed in text | 26px | 36px, as before |
| H4 typed in text | as before | as before |

- "In text" is a text block, the case header's summary, home's bio (the same text, with the same H2 and H3 in its menu), and the same fields on the editor's canvas at that width. A heading inside a list or a quote in text follows too.
- Face, capitals, the line height's ratio and the margins above and below (set in rem) are untouched. What is set in em on the heading follows its size: the line itself, a link's underline and arrow, inline code.
- `docs/direction.md`'s Anton line now names this as the second place Anton goes under 36px.

## Gestures

None. Nothing here is pressed, hovered or dragged: the change is sizes in the stylesheet.

## Not covered

- Just above 720px (a tablet held upright, 768px) an H2 in text is 38px and an H3 is 36px: close again. He asked about the phone; this is left as it was.
- A Section heading block followed by an H2 in text now differ on a phone (36 and 31). Before they were the same size at every width.
