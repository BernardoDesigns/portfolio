# The index's preview window, in edit mode too

Bernardo, Jan 1, 2027 (screenshot of home's editor, a row hovered, no window): "I want the preview window to also show when you hover an index row when in edit mode".

## Before

On the public home, a mouse resting on an index row opens the preview window at the pointer: the study's labels, title and summary, with the pointer as a "Click to open" pill at its foot (`ScrollDot`, `previewWindow`). On `/edit`, home in edit mode, `HomePage` passes no previews and draws no dot, so a hovered row shows nothing.

## What it does

1. **Where.** On `/edit`, on the rows of the index, with a mouse (a fine pointer that can hover). The same window as the public home: same words, same place at the pointer, same pause (200 ms) before it opens, same swap when the pointer goes from one row to the next.
2. **The pill.** Over a row's link the pointer becomes the "Click to open" pill, as on the public home. A click still opens that study's editor, as today. A locked study's row reads "Click to open" too: in the editor its link opens the editor and asks for no password.
3. **The words.** Each row's preview is the study as the editor would open it: its draft when it has one, else the published page. Title, the labels' line, and the summary as plain words. A draft never published and a hidden study have a window too. A study whose file can't be read lists by its slug with an empty summary.
4. **Where it steps aside.** Over a row's move handle, its three-dot menu, an open row menu, the "New case study" row, and anywhere off the list, there is no pill and no window, and the pointer is the editor's own. While a row is being carried to a new place, and while a row's menu is open, nothing shows.
5. **Keyboard and reduced motion.** As on a case study's end rows: a row's link with keyboard focus gets the pill and the window on the row, at once. With reduced motion the window sits on the row and does not trail.
6. **Touch.** Nothing changes: a tap on a row opens its editor. The phone's dock is not added to edit mode.
7. **The public pages** are not changed.

## My calls

- The pill comes with the window, as on the public home, and keeps its words "Click to open".
- No dock on a phone in edit mode: the first tap keeps opening the editor.
- Home's editor only. The two rows that end a case study are not given a window inside a study's editor (they sit in the canvas frame; a change of its own).

## Gaps answered (gap test, Jan 1, 2027)

1. "Its tests pass unchanged" means the public window's behaviour. The one test that said edit mode passes no previews is rewritten (the dock stays out, the window comes in), and the load test gains `summary`.
2. In edit mode the slab sits on the row's box, not on the link, so 6px lay between two links. The link now reaches up over its slab (`.index-edit-list .index-row::after`), so the window swaps and never shuts. Anything in the list that is not a row's link is a full leave: the small dot never shows in edit mode.
3. The cursor is hidden by a rule of its own (`.dot-cursor .index-edit-list .index-row`), and comes back when the pill is held off the pointer near the top of the screen. The editor's own pointer rules (`pointer-yields.ts`) are not touched; its pencil dot already hides over a hovered link.
4. Stepping aside is a full leave, which takes `dot-cursor` off, so the handle keeps its grab hand.
5. Nothing shows while the list holds a carried row or an open row menu, while it drains into a study, or while a field is open (`EDIT_QUIET`, `HomePage.tsx`). The keyboard's seat obeys it too.
6. A press on a row shuts pill and window at once, and they stay shut while the list drains. Leaving the page shuts them too.
7. During Publish all a row's click does nothing (as built in PR 389). The pill and the window still show.
8. Rows change places under a still pointer (the handle's arrow keys, a row let go, a menu closing): what is under the pointer is asked again after a row's transition ends and after a key comes up. Not while the keyboard holds the pill on a focused row: the mouse has no say until it moves (found by the Critic).
9. See 5: nothing shows while a field is open.
10. The dot's anchor is the last child of `.home`, outside the wiped-in parts, at the row dot's own height (z 7): over the page, under the editor's bar, row menus, dialogs and the draft sheet.
11. With the keyboard the pill sits on the focused row and the window opens beside it, over that row's status words. Accepted, as on a case study's end rows.
12. `summary` on a listed study is its summary's words alone (`plainText`), empty when the file can't be read. The page builds each preview under the editor's address for the row and never marks one locked.

## Acceptance

1. On `/edit` at 1280 wide, a mouse resting on a row's title opens the window with that study's title and summary, and the pill reads "Click to open".
2. Moving to the next row swaps the words without the window closing.
3. Over the move handle and the three-dot menu the pill and the window are gone.
4. A click on the row still opens `/edit/work/<slug>`.
5. Dragging a row by its handle shows no window.
6. The public home's window is as before (its tests pass unchanged).
