# Sketch: page-arrival

## Inputs

- User: a design lead looking through Bernardo's work on a laptop or a phone, who has just pressed a study's row on home
- Arrives from: home's index list, or the rows that end a case study, by a press on a row, not signed in
- Options: 1
- Finish: polished
- Surface: the ground behind the page while a case study opens from a row
- Real components: the home page, a case study's header and header anchor, the seams, the grain
- Look: docs/direction.md
- Kind: promoted
- Sheet: index.html

## Life

- Arrive: home's list, a row pressed, the old page still standing while the server answers | next: wait | feels: held
- Empty: same as Arrive
- First: the list drains, the seams go with it, and boards pour down the columns behind the page from under the press, each a touch darker and bringing its seam back | next: watch | feels: poured
- Crowded: the title slides in and the header anchor draws over the boards still pouring at the far columns | next: read the title | feels: busy, on purpose
- Broken: a visitor who asked for less motion, or a browser with no view transitions: no drain and no pour, the study is simply there | next: read | feels: plain
- Return: the last board dries and the ground is the ground again, seams where they always stand | next: scroll | feels: settled
Hardest: Crowded, because the title lands 340ms in while the pour runs to 1125ms, so for most of a second two things move at once and the title has to stay the loud one

## Jobs

- Board | job: fills the bare beat while a study opens from a row, behind the page, in the ground's own color | also on: every study opened from a home row or from the rows that end a study | never: covers type or images, never delays the title, never runs on any other link

## Options

- opt-1 | structure: the page drains as today while 14 boards pour down behind it from under the press, nearest first, each bringing back its slice of the seams and drying from a touch darker; the title slide and header anchor play over it at today's moments | assumes: only a study opened from a row gets it, since no other link has a bare beat; a board dries once it is down, not when the page lands; a keyboard's press pours from the middle of its row

## Existing UI

- the home page | from: app/(site)/page.tsx | states: the list at rest, captured from the running build on Dec 30, 2026 (shots/home-*.png), desktop and phone, light and dark
- a case study's header and header anchor | from: components/blocks/CaseStudyHeader.tsx | states: Humble Bundle's header at rest, captured the same way (shots/study-*.png), with the headline's band and the anchor's pieces cut apart so each plays with the site's own timings
- the seams | from: components/Seams.tsx | states: at rest, drawn at the stylesheet's own positions, strength and width
- the grain | from: components/Grain.tsx | states: the stylesheet's own tile, blend and strength

## Pick

- Pick: opt-1
- Shot: pick-desk-light-arrive.png | stop: Arrive
- Shot: pick-desk-light-pour.png | stop: First
- Shot: pick-desk-light-title.png | stop: Crowded
- Shot: pick-desk-light-landed.png | stop: Return
- Shot: pick-phone-dark-pour.png | stop: First
- Shot: pick-phone-dark-title.png | stop: Crowded
- Faked: Broken | the sketch's Reduced motion button stands in for the visitor's own setting
- Source: index.html
- Setting: One pour = 380ms (a board takes 1.25 of it, 475ms)
- Setting: Between boards = 50ms
- Setting: Pour starts after = 0ms
- Setting: Fresh pour darker by = 10%
- Setting: Front of the pour = None
- Setting: The server takes = 300ms (the sketch's stand-in, not a value to build)
