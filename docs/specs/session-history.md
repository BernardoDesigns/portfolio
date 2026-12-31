# SPEC: Session history, with a look before the restore

Approved as shown: Acceptance criteria | "your picks" | 2026-12-30 17:35
Approved as shown: States to cover | "your picks" | 2026-12-30 17:35

Gaps: 25, 25 answered

Four dry runs by fresh readers, Dec 30, 2026, found 9, 9, 3 and 4. Each is answered in an indented line under the criterion it belongs to, with the reader's pick unless the line says otherwise. The answers are the spec author's, not Bernardo's: none changes a line he approved, and the three that could are under Open questions. No fifth dry run was made, so the last four answers have not been read by a fresh reader.

Bernardo, Dec 30, 2026: "I'm starting to wonder if version history is worth it.. as I am using the editor more and more I think a more robust session history is the most practical.. I only get a few undo's with command z atm". Then: "yea let's get a sketch and if possible have a session survive a page refresh". His pick, 17:29 ET: "I pick opt-4 because the less UI the better and I expect the page to update entirely, a small preview may cut out other edits".

## Goal

In a case study's editor, the undo steps of this tab last through a refresh, and Page > History lists them so he can look at any earlier moment on the page itself and restore it.

Core task: Bring the study back to how it looked three edits ago, and keep it that way.
Core task done when: "Restored"
Form after an edit: none, no form is replaced
Focus when gone: Restore and Back to now go when the look ends, focus lands on the row "Now"; the History list goes when it closes, focus lands on the Page button

## User and core tension

- User: Bernardo, two hours into editing a case study in the browser, who wants to go back further than Command Z seems to take him
- Arrives from: a refresh of the study he is editing, at its /edit/work address, signed in, with an autosaved draft

He wants to go far back without fear. Looking at an old moment must cost nothing, and it must be plain which page is the real one.

Promises:

- "a preview of the page before I commit to restoring to that version" (his words, Dec 30, 16:24 ET)
  Check: `npx playwright test --config e2e/gate/playwright.config.ts --project=gate e2e/gate/session-history.e2e.ts` | against: fake
  Kept when: "Looking at" + "Back to now"

The check looks at a moment, goes Back to now, reloads, and finds the draft as it was before the look: no save was made from the looked-at page.

## Acceptance criteria

The thirteen lines below are the list as he saw it. The lines indented under one are how it is built, mine, and his to change.

- [ ] 1. After a refresh in the same tab, the undo arrow is lit and Command Z takes back the last edit from before the refresh.
  - Kept: every step (the study's data as it was), the place among them, and the time each was made. In the tab's `sessionStorage`, one entry per study slug.
  - The kept steps are used when the draft the editor has just loaded equals one of them. The editor then stands at that step (the newest one that matches), and newer kept steps wait under Redo. So a refresh made before the last autosave went out keeps its history and loses nothing: Redo brings the unsaved steps back. When it equals none, criterion 8.
  - Equal means: both sides passed through the save's own round trip (`fromEditorData` then `toEditorData` in `lib/puck/editor-data.ts`), `updatedAt` left out, then the same JSON. A trimmed caption is not a difference.
  - His own Discard draft and Unpublish clear the kept steps before they reload the page. The list then opens empty with no line: nothing was changed somewhere else.
  - Steps he had undone before the refresh are kept too, so Redo still works after it.
- [ ] 2. Page > History opens a list. "Now" is on top, then one row per step, newest first, each with what changed and its time.
  - The list hangs where the Page menu hangs and takes the place of today's note ("Undo and redo cover this session...").
  - "Now" is the page as it is. Under it, one row per step at or before the current place: the row's words say what that step changed, its time is when it was made. The row for the current step itself is "Now", so the first row under it is the step before.
  - The last row is the page as it was when this tab first opened the study: "Opened 2:41 PM". When older steps have fallen off (criterion 7) it reads "Earliest kept 2:41 PM".
  - Steps he has undone (waiting for Redo) are not rows. Redo reaches them as before. The header counts the steps at or before the current place: "Now" and the rows under it, the "Opened" row left out.
  - "Now" carries the time of the current step, as the still shows ("Now 3:14 PM"). With no steps it carries the time this tab opened the study, and there is no "Opened" row.
  - A step whose page is the same as the step before it (a selection only, by the equal test of criterion 1) gets no row. It stays an undo step; a look at the row under it shows the same page.
  - Five rows show; the rest scroll inside the list. The header reads "History" and the count, "14 steps". With no steps the header has no count.
  - While the list is up, the Page button shows as open (`aria-expanded`), as it does for the menu. A press on Page only closes the list, and ends a look; focus stays on Page, and a second press opens the menu.
  - The foot is empty in the default state: the header has the count and the last row says how far back it goes. The foot holds only "No steps yet", the two buttons of a look, the line after a restore, or criterion 9's line. The sketch's "9 more · press a row to look" is not built.
  - Times are the browser's local time, as "3:13 PM". A step from another day adds the date: "Dec 29, 3:13 PM".
  Dismissed by: Escape, a press outside the list, the Page button
  Stays: until he closes it
  Haptic: none, nothing is committed by opening a list
- [ ] 3. Press a row and the page shows that moment, full size, scrollable, not editable. A line reads "Looking at 3:13 PM · before Typed in a text block". Nothing is saved.
  - The page shows the study as it was right after that row's step. The line names the row's time and the step above it ("before ..."). On the "Opened" row, with a step above it, the same form.
  - The pressed row is marked. Rows above it are dimmed. Other rows can be pressed to look at other moments. Pressing "Now" is Back to now.
  - The list's foot swaps its count line for two buttons: "Back to now" and "Restore 3:13 PM".
  - Not editable: no block can be selected, no text takes a caret, nothing drags, no file drops. Links and controls inside the study's blocks do nothing while looking. The site's own bar and footer links in the canvas still leave the study, as criterion 6 says.
  - While looking, a press on the page or on the bar's device buttons leaves the list open and the look on. Only Escape, the Page button, Back to now and the "Now" row end a look. (With no look on, a press outside closes the list, as criterion 2 says.)
  - The page's scroll stays where it is when a look starts, when another row is pressed, on Back to now and on Restore. Nothing jumps to the changed block.
  - announced: the "Looking at" line, politely. focus: stays on the pressed row.
- [ ] 4. While you look, autosave and Publish wait and no block tools show.
  - Nothing is written to the draft from a looked-at page, by any path. Publish is dimmed. Undo and Redo are dimmed and Command Z does nothing.
  - The page tools bar stays. The device previews work.
  - A save that was already waiting when the look began is sent first, from the real page. If that save fails or meets a conflict, the look does not start: the list closes and the save's own layer shows, as it does over the Page menu today.
  - While a publish, a copy, a delete or an unpublish runs, the list opens and can be read, but its rows are `aria-disabled`: no look and no restore until the answer is in.
- [ ] 5. Restore makes that moment the page as one new step. Command Z right after brings back where you were. No later step is thrown away.
  - The new step goes on top of every kept step, the undone ones included. Its row reads "Restored 3:13 PM".
  - When steps wait under Redo at the time of a restore, the page he is on is first put on top of them as a step of its own (its row reads "Edited the page"), then the restored moment on top of that. So Command Z right after a restore always lands on the page he was on. With nothing undone, the restore is one step.
  - The look ends, the list stays open at "Now", a line reads "Restored 3:13 PM" until the list closes, and autosave saves the page as any edit.
  - announced: "Restored 3:13 PM". focus: the row "Now".
- [ ] 6. Back to now, Escape, or closing the list puts the page back with nothing changed.
  - Leaving the study while looking (a link in the bar, Exit, closing the tab, a refresh) is the same: the page he comes back to is "Now". Nothing asks first, since nothing is lost.
  - Escape while looking ends the look and leaves the list open. A second Escape closes the list.
- [ ] 7. The last 100 steps are kept. Older ones fall off and the list's last line says how far back it goes.
  - As built: the list shows the newest 100 and 100 are kept through a refresh. In one sitting without a refresh, Command Z can still go back further than the list does. (This line first said the cap holds in the editor too. Trimming Puck's own steps while he works was not built.)
- [ ] 8. If the draft was changed in another tab or device, the steps start over and the list says "History starts over: this draft was changed somewhere else."
  - The line shows in the list in place of the rows under "Now", until the first new step. Undo is dim, as on a fresh open. The foot is empty then: no "No steps yet" beside it.
  - After a start over, "Now" and later the "Opened" row carry the time of the load that started over, not of the tab's first open. The same after his own Discard draft and Unpublish.
  - A draft that could not be read (the editor opens the published page and says so) clears the kept steps and shows no line: the list opens empty.
- [ ] 9. In a private window or with storage full, the editor works as today and the list says "Steps aren't kept through a refresh in this window."
  - The line shows only when the browser has no `sessionStorage` or a write to it fails. A private window that keeps steps (today's browsers do) behaves like any other and shows no line.
  - Storage full: other studies' kept steps in this tab are removed first and the write tried again. Then the oldest half of this study's kept steps is left out of the write, once. If it still fails, nothing is kept. All of this is about storage only: the list and Undo keep every step they have until a refresh.
  - The line is a row of its own at the bottom of the rows, above the foot, so it shows beside whatever the foot holds.
- [ ] 10. Close the tab and come back: the draft is there, the steps are not.
- [ ] 11. Phone: the list covers the lower half with rows 44px tall, the page shows above it.
  - Under 700px wide. The "Looking at" line sits at the top of the page's part.
  - The list sits above the page tools bar, full width, as the Page menu does (shots/phone-dark-menu.jpg). It is as tall as its rows need and half the screen at most. The foot's buttons stay at its bottom edge while the rows scroll.
  - Nothing is cut short at any width. When the two buttons don't fit on one line they stack full width, Restore under Back to now. A row's name wraps to a second line with its time kept at the right of the first, and the row grows past 44px.
  - not from the library: 44px is the sketch's value
- [ ] 12. Keyboard: arrows move through rows, Enter looks, Escape is Back to now, and focus returns to Page. A screen reader hears the "Looking at" line.
  - Opening the list puts focus on "Now". Tab from the rows reaches Back to now, then Restore. While a look is on, Tab from Restore goes back to the rows: focus stays in the list. With no look on, Tab out of the list closes it, as the Page menu does.
- [ ] 13. Step names: Typed in a text block, Moved a block up or down, Added, Removed, Changed a caption, Changed settings, and "Edited the page" for anything else.
  - Read from the difference between a step and the one before it. A block is named by its kind in the Add menu's words, in lower case: "Added a slide show", "Removed a divider", "Moved an image up", "Moved an image down". The block the Add menu calls "Text" is "a text block" in a row ("Added a text block", "Moved a text block up"), to match "Typed in a text block". "Before / after" is "a before / after".
  - A step's name is worked out when the step is made and kept beside it in storage, so it reads the same after a refresh.
  - A move names the block he moved: the one selected in that step. With none selected, the block that travelled furthest, and for a swap of two neighbours the one that went up.
  - "Typed in a text block": a Text block's words changed. "Changed a caption": any block's caption changed. "Changed settings": anything else on one block that is not typed on the page (a link, a shape, its columns), or the study's own settings (slug, hidden, order). "Edited the page": more than one block changed at once, and words typed anywhere but a Text block or a caption (a section heading, the header's title, eyebrow, summary, labels and numbers).

Words on the screen:

- default | header: "History", count: "14 steps" ("1 step" for one), first row: "Now", last row: "Opened 2:41 PM" or "Earliest kept 2:41 PM"
- default | rows: "Typed in a text block", "Moved a slide show up", "Moved a slide show down", "Added a slide show", "Removed a slide show", "Changed a caption", "Changed settings", "Edited the page", "Restored 3:13 PM"
- empty | foot: "No steps yet"
- looking | line: "Looking at 3:13 PM · before Typed in a text block", buttons: "Back to now", "Restore 3:13 PM"
- default | line after a restore: "Restored 3:13 PM"
- started over | line: "History starts over: this draft was changed somewhere else."
- not kept | line: "Steps aren't kept through a refresh in this window."

## States to cover

- default
- empty
- least room
- selected
- shortest content
- crowded
- looking
- started over
- not kept
- hover
- focus

What each is: empty is only "Now" with "No steps yet". Least room is a 320px phone. Selected is the row being looked at. Shortest content is one step. Crowded is 100 steps.

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/session-history/pick-desk-list.png and pick-desk-looking.png

Direction: docs/direction.md
Sketch: docs/sketches/session-history/

Pink is the editor's color (docs/direction.md): the list, the line and the buttons are editor chrome and use the editor's kit as the Page menu does. The sketch's yellow "new" tags are the sketch's, not the build's.

## Out of scope and protected paths

Out of scope:

- Past published versions (version history). Parked until launch.
- Home's editor and the Photography editor.
- Steps shared between tabs, windows or devices.
- How typing is cut into steps. It stays as Puck does it (a pause ends a step).
- The published content in `content/` and `public/media/`.

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

None of the four exists under those names here. The build does not touch `app/api/`, `lib/edit/` sign-in code or `proxy.ts`.

## Definition of done

This repo's floor (AGENTS.md): types, lint, unit tests, the gate browser tests, the frozen test, and the new browser test five times in a row. A Critic reads the last commit of code.

- G9 PR hygiene | size: one PR. One surface, new files beside the Page menu, no content format change.

Tested by: `e2e/gate/session-history.e2e.ts` on a throwaway study (kept through a refresh; look, Back to now, reload, the draft unchanged; Restore then Command Z; the started-over line after the draft is changed behind the tab), unit tests for the step names and the store. Owed on a real device: his iPhone, for the list at half height and a private window.

## Open questions

- The promise is quoted from his Dec 30 message, not said in answer to "what must never break". Owner: Bernardo.
- Opt-4 on a phone was never drawn. Built from criterion 11's words. Owner: Bernardo, on his iPhone.
- 100 steps and five visible rows are first guesses. Owner: Bernardo.
- Words typed in a section heading or the header read "Edited the page", the approved list's catch-all. Better names ("Typed in a section heading", "Typed in the header") are new words and need his yes. Owner: Bernardo.
- Criterion 9 as he approved it names a private window. Browsers keep `sessionStorage` in one, so the line will not show there. Owner: Bernardo, if he wants it otherwise.
