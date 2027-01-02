# Sketch: emoji-in-text

## Inputs

- User: Bernardo, the site's one editor, writing or touching up a case study's text, mostly on his Mac and now and then on his iPhone
- Arrives from: a case study's editor (/edit/work/ and the study's slug), signed in, with the caret in a text and the text bar under it
- Options: 3
- Finish: polished
- Surface: the text bar with a text selected
- Real components: PointerMenu, StatusChip, editor layer surface, editor field
- Look: docs/direction.md
- Kind: flat
- Sheet: https://claude.ai/artifact/AJCNpVQZkESsSu6i6dkpsi

## Life

- Arrive: the text bar as it is today with one more tool, a face, after Link | next: press the face, or go on typing | feels: familiar
- Empty: the layer opens with no emoji used lately, so the Lately row is left out and the groups start under the search field | next: search, or scroll the groups | feels: ready
- First: the layer under the bar, search focused, a press puts one emoji at the caret and the layer stays | next: press another, or Escape back to the text | feels: quick
- Crowded: many = 1,898, every emoji up to Unicode 15.1; nine named groups scroll inside the layer and the search field stays put | next: type a few letters to narrow it | feels: findable
- Broken: the list does not load, so the layer says so in words and the bar is as before; on a phone the face is not there at all, because the keyboard has its own emoji key | next: close and open again, or use the device's own picker | feels: told, not stuck
- Return: the ones he used last are first, in a row of eight called Lately | next: one press | feels: remembered
Hardest: Crowded, because some 1,900 small pictures in a 320px layer is where a picker turns into a hunt

## Jobs

- Face tool | job: open and close the emoji layer for the text the bar belongs to | also on: captions and headings, wherever Link is | never: show on a touch screen
- Emoji layer | job: find one emoji and put it at the caret | also on: this bar only | never: take the caret out of the text for good, or change the text's marks
- Lately row | job: keep the eight used last one press away | also on: every text in this browser | never: be saved with the site or a draft
- Colon list (opt-2) | job: offer matches while a colon and letters are typed | also on: not built | never: swallow a real colon
- Short set (opt-3) | job: hold eight emoji he chose for the site | also on: not built | never: grow into a full picker

## Options

- opt-1 | structure: a face tool after Link opens a layer in the Link layer's place, with search first, then Lately, then every group | assumes: the editor may carry the emoji list and its names; a mouse is how he edits most
- opt-2 | structure: no tool, a list of matches opens over the line while a colon and letters are typed | assumes: he remembers it is there; an Escape now and then for a real colon is fine
- opt-3 | structure: the same face tool opens one row of eight emoji he chose, set in Page, Settings | assumes: eight is enough; he wants one small vocabulary across studies
Shared: nothing is added on a phone, whose keyboard has an emoji key; an emoji is plain text and publishes as such; visitors see their own device's drawing of it

## Existing UI

- PointerMenu | from: components/editor/PointerMenu.tsx | states: text mode under a paragraph, at 760 wide with a mouse and at 390 wide by touch
- StatusChip | from: components/editor/PointerMenu.tsx | states: unpublished, folded to its dot
- editor layer surface | from: app/globals.css | states: hung under the menu
- editor field | from: app/globals.css | states: empty with its placeholder

## Pick

- Pick: opt-1
- Shot: arrive.png | stop: Arrive
- Shot: first.png | stop: First
- Shot: first.png | stop: Crowded
- Shot: phone.png | stop: Broken
- Faked: Empty | not drawn: it is First without the Lately row
- Faked: Broken | the list that does not load is in words only; the phone's bar is drawn
- Faked: Return | First shows a Lately row
- Source: EmojiSketch.stories.tsx.txt
- Settings: none
