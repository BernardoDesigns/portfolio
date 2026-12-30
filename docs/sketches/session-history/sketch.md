# Sketch: session-history

Bernardo, Dec 30, 2026: "I'm starting to wonder if version history is worth it.. as I am using the editor more and more I think a more robust session history is the most practical.. I only get a few undo's with command z atm". Then: "yea let's get a sketch and if possible have a session survive a page refresh".

## Inputs

- User: Bernardo, two hours into editing a case study in the browser, who wants to go back further than Command Z seems to take him
- Arrives from: a refresh of the study he is editing, at its /edit/work address, signed in, with an autosaved draft
- Options: 3
- Finish: wireframe
- Surface: the editor's undo history for one study, in one browser tab
- Real components: the page tools bar with its undo and redo arrows, the Page menu, the History note
- Look: docs/direction.md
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

Shared: every option keeps the steps through a refresh in the same tab and breaks typing into a step at each pause.

## Existing UI

- the page tools bar | from: lib/puck/chrome.tsx | states: undo dim (no steps) and undo lit (after three typed edits), captured from the running build on Dec 30, 2026 (shots/desk-dark-fresh.jpg, shots/desk-dark-tools.jpg, shots/phone-dark-tools.jpg)
- the Page menu | from: lib/puck/layer.tsx | states: open, captured the same way (shots/desk-dark-menu.jpg, shots/phone-dark-menu.jpg); not shown on the sheet, kept for the build
- the History note | from: lib/puck/layer.tsx | states: open (shots/desk-dark-note.jpg); not shown on the sheet, kept for the build

## Measured

- Undo has no step cap (Puck 0.24.2). In a gate test, 12 words typed with pauses came back one per Command Z, after an autosave and after Escape too.
- Typing with no pause of 250ms is one step. A refresh or leaving the study empties the steps: they live in memory.
- Puck takes a starting list of steps (`initialHistory`). Not built or run with kept steps yet.
