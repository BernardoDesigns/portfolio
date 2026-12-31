# Edit mode opens where the page was

Bernardo, Dec 30, 2026: "when I am in scroll down a page and enter edit mode I want my scroll position to be tracked so it doesnt send me back up to the page".

## What changes

- **In.** From a public page part way down, the edit key (and the hold on a phone) opens that page's editor as far down as the page was. It is put there under the draft sheet, so when the sheet clears he is where he was.
- **Out.** Exit edit mode, to the public side of the same page, opens it as far down as the editor was.
- **Where.** A case study: the page whose editor draws it as it is, so the same distance down is the same place. Not the photography page: its editor has a drop strip over the roll, a field under every photograph, and the whole roll where the public page shows twelve. It opens at the top, as before. Through the sign-in dialog too: the place waits two minutes for the editor that opens after the password.
- **Not home.** The public home scrolls through its opening story for two screens and more, and its editor holds the story still, so the same distance down would land somewhere else. Home's editor opens at the top, as before. The index page, the 404 and the Under Construction page open home's editor, and keep no place either.

## How

The way in and the way out are page loads, so the place is a note in the tab's session storage (`lib/shortcut/keep-place.ts`): the page it is for, how many pixels down, and when. It is written as the load starts, read once by the page it was written for, and not used after two minutes. A way in or out that keeps no place forgets an old one. The editor of a study scrolls inside its canvas, so the place is put on the canvas's window there.

As the editor opens, its page is not yet tall enough for the place. It is put again each time the page has grown, until it holds, then let go. A page that has stopped growing short of the place is left at its end, and never put back, so a drag on its scroll bar is not fought. It is also let go at his first wheel, touch, key or press, and after four seconds.

## Gap test

1. At the top of the page? No note; the editor opens at the top, as before.
2. The editor reloaded, or opened by its address? The note was read once, or was never written: the top.
3. Exit to another page (a deleted study, a link)? No note: only the public side of this very page.
4. The editor's page is a different height from the public page (an unpublished draft with more or fewer blocks)? The same number of pixels down, or the end of the page if it is shorter. Not matched block for block.
5. A different window size between the two? Same pixels; it is the same tab.
6. He scrolls while it is still being put? It lets go at once.
7. Session storage refused (private mode)? Nothing is kept, and nothing breaks.
8. The photography page keeps no place (see Where). Struck: from a later page of photographs (/photography/2) the editor opens the same number of pixels down its own roll, which is not the same photographs.
9. Back, in the browser: the browser's own, untouched.

## Assumptions

- A1: "tracked" means the same distance down the page, not the same block. The page is the editor, so they are the same thing unless the draft differs from what is published.
- A2: the way out does the same, though he named only the way in.
- A3: two minutes and four seconds are my numbers.
- A4: home is left out, for the reason above. Bringing home along means matching by section, not by distance.

A fresh reader's dry run (Dec 30, 2026) found 8 gaps. Answered above: home and the pages that open home's editor (2, 3), a cancelled sign-in (the note goes stale in two minutes, and any way in that keeps none forgets it) (4), "until it holds" is within a pixel, and a page too short stays at its end (5), the let-go listeners are on the window that scrolls, and a scroll bar drag is not heard, which is why it lets go as soon as it is there (6). The hold on home's dot (1) goes to home's editor, which keeps no place. A study opened from an index row keeps none and plays its header as before (7). With the iframe off (walks) the page itself is the window (8).
