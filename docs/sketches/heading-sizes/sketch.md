# Sketch: heading-sizes

## Inputs

- User: Bernardo, reading his own Atelier case study on his iPhone, where a section title and an H3 in the text under it looked like one level
- Arrives from: the home page's index on a phone, a tap on a study, signed out
- Options: 2
- Finish: polished
- Surface: a case study page under 720px wide, its section title and the headings typed in its text
- Real components: SectionHeading, RichText
- Look: docs/direction.md
- Kind: interactive
- Sheet: https://claude.ai/artifact/PUe45cXWqmZkKTVQiUDpSH

## Life

- Arrive: a section title with its eyebrow and rule, then running text | next: scroll | feels: clear
- Empty | does not happen: a published study always has text
- First: the first H3 in the text under a section title, smaller than the title | next: scroll on | feels: ordered
- Crowded: a long title on two lines over an H3 on two lines | next: scroll on | feels: calm
- Broken | does not happen: sizes are the stylesheet's, nothing loads
- Return: the same page opened again, the same sizes | next: scroll | feels: familiar
Hardest: First, because the step has to read at a glance in Anton, where every size is loud

## Jobs

none, no new parts

## Options

- opt-1 | structure: the section title steps up to 48px on a phone, the H3 stays 36px | assumes: a long title on three lines is fine; an H2 typed in text grows with it
- opt-2 | structure: the section title stays 36px, the H3 steps down under it (28px on the sheet) | assumes: Anton under 36px still reads as a heading beside running text; the 36px floor was about the desktop
Shared: nothing changes from 720px up, the section title keeps its eyebrow and rule, the H3 keeps none, a slider on each size

## Existing UI

- SectionHeading | from: components/blocks/SectionHeading.tsx | states: his Atelier study's own title, captured from the running build at 390px wide (phone.html), wearing the site's stylesheet
- RichText | from: components/blocks/RichText.tsx | states: his study's own text with its H3, in the same capture

## Pick

- Pick: opt-2
- Shot: pick-sheet.png | stop: Arrive
- Shot: pick-sheet.png | stop: First
- Faked: Crowded | the capture holds one title and one H3, not a long pair
- Faked: Return | the sketch starts over on each load
- Source: index.html
- Setting: section title = 36px
- Setting: H3 in text = 26px
