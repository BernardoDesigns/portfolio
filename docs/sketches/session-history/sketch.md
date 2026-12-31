# Sketch: session-history

Bernardo, Dec 30, 2026: "I'm starting to wonder if version history is worth it.. as I am using the editor more and more I think a more robust session history is the most practical.. I only get a few undo's with command z atm". Then: "yea let's get a sketch and if possible have a session survive a page refresh".

Round 2 (opt-4, opt-5) follows his words on round 1, Dec 30, 16:24 ET: "I like opt-2 if it shows me a preview of the page before I commit to restoring to that version. The timestamp is a nice addition". Also his: "I think its rare that I would be working in multiple tabs and devices".

His pick, Dec 30, 2026, 17:29 ET: "I pick opt-4 because the less UI the better and I expect the page to update entirely, a small preview may cut out other edits". Two minutes before: "keep opt 4", which the parser refused (no hyphen, no line for opt-5). The phone was drawn for opt-2's list only; opt-4 on a phone is words on the sheet and goes to the SPEC.

Measured, Dec 30, 2026: undo has no step cap (Puck 0.24.2); in a gate test, 12 words typed with pauses came back one per Command Z, after an autosave and after Escape too. Typing with no pause of 250ms is one step. A refresh or leaving the study empties the steps: they live in memory. Puck takes a starting list of steps (`initialHistory`); not built or run with kept steps yet.

## Inputs

- User: Bernardo, two hours into editing a case study in the browser, who wants to go back further than Command Z seems to take him
- Arrives from: a refresh of the study he is editing, at its /edit/work address, signed in, with an autosaved draft
- Options: 5
- Finish: wireframe
- Surface: the editor's undo history for one study, in one browser tab
- Real components: the page tools bar, the Page menu, the History note
- Look: docs/direction.md
- Kind: flat
- Sheet: index.html

## Life

- Arrive: the study as he left it after a refresh, the undo arrow lit, the steps of this tab kept | next: undo, redo, or go on editing | feels: nothing was lost
- Empty: a study opened for the first time in this tab, no steps, the undo arrow dim as today | next: edit | feels: plain
- First: the first edit lands, the undo arrow lights | next: undo it or go on | feels: safe
- Crowded: many = unknown, asked in the SPEC; the oldest steps fall off the far end and the view says how far back it goes | next: undo as far as it goes | feels: deep enough
- Broken: the draft was changed on another device or tab so the kept steps no longer fit; the tab's storage is full; a private window keeps nothing | next: undo starts over from the page as it is, and the editor says so | feels: told, not tricked
- Return: the tab was closed and the study opened again: the draft is there, the steps are not | next: edit | feels: a clean desk
Hardest: Broken, because steps kept from a draft that has since changed would undo into a page that is no longer there

## Jobs

- Kept steps | job: carry this tab's undo steps through a refresh | also on: home's editor and the photography editor, designed later | never: bring back a step made on a draft that has since changed
- History list (opt-2) | job: show the session's steps by name so one can be gone to | also on: this view only | never: stand in for past published versions
- Step strip (opt-3) | job: travel many steps in one hold | also on: this view only | never: change what a plain press of the arrow does

## Options

- opt-1 | structure: no new surface; undo and redo keep working after a refresh and one line of words above the bar says how many steps were kept | assumes: he never needs to see the steps, only walk them; the line leaves on its own
- opt-2 | structure: Page > History opens a list of the session's steps, newest on top, each named for what changed, and a press on a row goes there | assumes: a step can be named from what changed between two states; the list replaces today's note
- opt-3 | structure: a hold on the undo arrow grows a strip of steps from it, a slide along it reads each step and letting go lands there | assumes: a hold is findable with nothing on the arrow to say so; a keyboard walks the strip with arrow keys

- opt-4 | structure: opt-2's list, and a press on a row shows that moment on the page itself, full size and not editable, with Restore and Back to now in the list; nothing changes until Restore | assumes: looking is not a step and autosave waits; Restore is one step that Command Z takes back; Escape is Back to now
- opt-5 | structure: opt-2's list, and pointing at a row hangs a small picture of the page at that moment beside it; a press on the row restores | assumes: a small picture is enough to tell moments apart; a phone needs a first tap to see it

Shared: every option keeps the steps through a refresh in the same tab and breaks typing into a step at each pause.

## Existing UI

- the page tools bar | from: lib/puck/chrome.tsx | states: undo dim (no steps) and undo lit (after three typed edits), captured from the running build on Dec 30, 2026 (shots/desk-dark-fresh.jpg, shots/desk-dark-tools.jpg, shots/phone-dark-tools.jpg)
- the Page menu | from: lib/puck/layer.tsx | states: open, captured the same way (shots/desk-dark-menu.jpg, shots/phone-dark-menu.jpg); not shown on the sheet, kept for the build
- the History note | from: lib/puck/layer.tsx | states: open (shots/desk-dark-note.jpg); not shown on the sheet, kept for the build

## Pick

- Pick: opt-4
- Shot: pick-desk-list.png | stop: Arrive
- Shot: pick-desk-looking.png | stop: Crowded
- Faked: Empty | words only, in the sheet's stops table; no still drawn
- Faked: First | words only; the list with one row was not drawn
- Faked: Broken | words only, in the sheet's stops table; he called the case rare, so it gets a plain line
- Faked: Return | words only, in the sheet's stops table
- Source: index.html
- Settings: none
