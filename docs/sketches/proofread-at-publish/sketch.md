# Sketch: proofread-at-publish

## Inputs

- User: Bernardo, the site's one editor, publishing a case study he has just rewritten, often several times a day, on his Mac or his iPhone
- Arrives from: a case study's editor (/edit/work/ and the study's slug), signed in, with unpublished changes and the bar's Publish button lit
- Options: 3
- Finish: polished
- Surface: the editor bar's layer after a Publish press
- Real components: StatusChip, PublishWalk, editor layer surface, editor button, the editor page
- Look: docs/direction.md
- Kind: flat
- Sheet: https://claude.ai/artifact/6JZEAzrtDJHDsc2JVzUXwE

## Life

- Arrive: the bar as it is today, Publish lit | next: press Publish | feels: ready
- Empty: the words were read and nothing was found, so no list shows and it publishes as today | next: nothing more to press, the publish runs | feels: unbothered
- First: a list of three slips above the bar, each a before and an after, ticked, the doubted word unticked | next: Fix 2 and publish, Publish as is, or Cancel | feels: quick
- Crowded: many = 12, his largest sweep of one study so far (PR 364 fixed 12 in Atelier); the list grows to the window's height less 16px and shows all 12 on a laptop and a phone, and scrolls inside itself only past that (drawn at 40) | next: untick any, then Fix 8 and publish, Publish as is, or Cancel | feels: in hand
- Broken: the reader does not answer in time, so it publishes as today and says the words were not checked; a fix cannot be written because the text changed under it, so nothing is published and the list says which row | next: Publish again, or Publish as is | feels: told, not stuck
- Return: a word he kept, such as vibe-coded or MedTech, is not raised again on the next Publish | next: press Publish as usual | feels: remembered
Hardest: Crowded, because a long list in a short layer was the scrolling he asked to be rid of

## Jobs

- Slip list | job: show every slip found as a before and an after he can untick | also on: home's Publish all, designed later | never: publish or change a word he has not seen in the list
- Fix and publish button | job: write the ticked fixes and publish in one press | also on: this view only | never: fix an unticked row
- Publish as is button | job: publish the words exactly as written | also on: this view only | never: be the pink primary
- Kept words | job: remember a word he left unticked so it is not raised again | also on: every study's Publish | never: hide a different slip in the same sentence

## Options

- opt-1 | structure: slips join the existing Publish walk, one place at a time, the page scrolls to each, with Fix it and Keep mine before Next | assumes: he wants to look at each one; no fix all
- opt-2 | structure: one list of every slip above the bar, before and after, ticked, then one button that fixes the ticked ones and publishes | assumes: he trusts a before and after without its paragraph; a press on a row could still scroll to it
- opt-3 | structure: slips are underlined in the page's text, a press on one opens a small note to fix or keep it, and the bar carries the count and Fix all | assumes: pink marks in the text are fine in edit mode; on a phone the note sits over the text under it
Shared: the button's ring turns while the words are read; nothing found publishes as today; no answer from the reader publishes as today and says the words were not checked; a kept word is not raised again

## Existing UI

- StatusChip | from: components/editor/PointerMenu.tsx | states: unpublished with the tools open
- PublishWalk | from: components/editor/PublishWalk.tsx | states: one at a time on 2 of 3, one at a time on the last, show all with 12
- editor layer surface | from: app/globals.css | states: an alert layer joined to the bar
- editor button | from: app/globals.css | states: default
- the editor page | from: stories/EditPage.stories.tsx | states: the design systems study in edit mode

## Pick

- Pick: opt-2
- Shot: arrive.png | stop: Arrive
- Shot: first.png | stop: First
- Shot: crowded.png | stop: Crowded
- Shot: crowded-phone.png | stop: Crowded
- Faked: Empty | nothing is drawn, it is today's publish
- Faked: Broken | in words only, on the sheet and here
- Faked: Return | in words only
- Source: ProofreadSketch.stories.tsx.txt
- Setting: list height = the window's height less the bar, the count line, the buttons and 16px above (his words, Jan 2: "take up as much of the screen vertical height so I don't have to scroll so much")
