# Sketch: share-card

## Inputs

- User: a design leader or recruiter scrolling LinkedIn on a phone, who meets Bernardo's post between other posts
- Arrives from: his post in their feed, with nothing of his site open yet and no sign-in
- Options: 4
- Finish: polished
- Surface: the picture a platform shows when the site's address is pasted
- Real components: the seams, the grain, the B logo, the fingerprint, the header anchor
- Look: docs/direction.md
- Kind: flat
- Sheet: https://claude.ai/artifact/7Nj5CeGGFtdNtcM4RsPxxo

## Life

- Arrive: the card in a feed, about as wide as the phone, with the platform's own title and address under it | next: read it, tap it | feels: signed
- Empty: the card before the picture loads, the platform's title and address alone | next: wait, or tap | feels: bare
- First: the picture lands, the name and the print side by side | next: tap through to the site | feels: made by hand
- Crowded: many = one card among a feed's dozens, shown a thumb wide in a message or a small card; the name and the logo still read, the print is texture | next: tap it | feels: small but his
- Broken: a platform that kept its first read shows the old bare card; an app that cuts a square from the middle shows part of the name and part of the print; a platform that will not read a locked site shows no picture | next: tap the address | feels: plain
- Return: the same card every time the address is pasted, by anyone | next: tap it | feels: steady
Hardest: Crowded, because a card is often shown a thumb wide and everything small on it is lost

## Jobs

- Share card | job: says whose site the address is before it is opened | also on: every page of the site, one card for all | never: carries words that cannot be read at a thumb's width

## Options

- opt-1 | structure: the name alone, stacked on two lines under a full slab, his role as a mono stamp under it | assumes: lines sit apart so they do not touch; home's mast is tighter
- opt-2 | structure: the B logo in the middle, then the name and the role under it, all inside the middle square | assumes: type centred, though the site sets type flush left on a seam
- opt-3 | structure: his own case study header, the role as the label, the name as one headline, then the header anchor from edge to edge | assumes: the lines shown are the Atelier study's; home would get a set of its own
- opt-4 | structure: two parts side by side, the name under a slab at the left and the fingerprint as the picture at the right | assumes: the print, seen only on the 404 and Under construction pages, may be the site's face
Shared: one picture of 1200 by 630 (a JPEG as built) for every platform, drawn as a piece of the site at twice its size, on Poured grey or Ink

## Existing UI

- the seams | from: components/Seams.tsx | states: at rest, drawn with the stylesheet's own strength and width on the card's own 12 columns
- the grain | from: components/Grain.tsx | states: the stylesheet's own tile, blend and strength, light and dark
- the B logo | from: app/icon.png | states: the file itself, its own colors
- the fingerprint | from: public/fingerprint-mark.webp | states: the file itself, as a mask filled with the type color
- the header anchor | from: components/case/HeaderAnchor.tsx | states: at rest, captured from the Atelier study's page on a local build on Dec 30, 2026, light and dark

## Pick

- Pick: opt-4
- Shot: pick-large.jpg | stop: Arrive
- Shot: pick-large.jpg | stop: First
- Shot: pick-large.jpg | stop: Crowded
- Shot: pick-large.jpg | stop: Return
- Faked: Empty | the platform draws it; the sheet shows today's bare card for it
- Faked: Broken | the sheet shows a square cut from the middle as a stand-in for an app's own cut
- Source: pick-large.jpg
- Setting: Card ground = Poured grey
- Setting: Slab = as wide as the name
- Setting: Title on the card = none
- Setting: Address on the card = none
- Setting: Under the name = the B logo
- Setting: Name and slab = the charcoal of the B logo's disc
- Setting: Square = the B logo alone, where an app asks for a square of the site's own
