# The end of the photography page

Bernardo, Dec 29, 2026, from an iPhone screenshot of the page's end: "it still seems like we're holding space for the index rows... can we (if the site is locked) eliminate this vertical space and bring the footer and back to top arrow up a little.. and then when the site is unlocked we show just a single index row that says \"See selected work\"?" From the sketch he picked "Dot on the arrows' line" for the locked site and the plain "See selected work" row for the open one ("let's go with these settings").

## What was there

Nothing was held for index rows. Under the page arrows came their own room (40px on a phone, 80px on a desktop) and then the Top dot's band (128px and 210px): 168px and 290px from the arrows to the footer's rule, locked or not.

## While the whole site is locked

"Locked" is the page's `closed`: the whole site is locked and this visitor came in with the password.

- No row. There is no work to send the visitor to.
- The room under the page arrows goes.
- The Top dot has no band of its own. At the page's end it parks on the page arrows' line: at the right, on the line it always keeps (its edge 14px from the window's), its middle on the arrows' middle.
- From the arrows to the footer's rule: 28px under 700px, 42px from 700px, where the Top label hangs under the dot.
- A page with no arrows (one page of photos, or the Flickr button before the page has photos of its own) has no line to park on. There the dot keeps a short band under the page's usual room: 16px over it, and the same 26px or 40px under it.
- While the page scrolls the dot floats in the window's corner as before. Only where it comes to rest changes.

## While the site is open

- Under the page arrows, one row drawn as home's index rows are: a slab rule over and under it, "See selected work" in the index's type, the arrow at its right end, the fill under a pointer. No number, since it is no project. It spans all 12 columns.
- It is a link to home's list (`/#work`, where the footer's Work goes). In edit mode it goes to the editor's home (`/edit#work`) and leaves the canvas, as the bar's links do. Its words are not editable.
- It sits as far under the arrows as a study's end rows sit under its last block (`clamp(48px, 8vw, 120px)`), and the arrows' own room under them goes.
- The Top dot's band under the row is short: 16px over the dot, 16px under it and its label.
- A visitor who opened a hidden Photography page with the password, on an open site, sees the row.
- No preview window or drawer opens from this row: those belong to a study's row.

## The footer

Unchanged. On an open site it holds Work, GitHub, LinkedIn, the camera, the envelope and the switch at every width; it has no plus menu (the plus is the header's, on phones). On a locked site it holds the camera, the envelope and the switch.

## Gap test (Dec 29, 2026: 6 gaps, 6 answered)

1. A signed-in editor on a locked site is not a locked visitor: the public page gives him the full bar, the row and the open end, as it gave him the full bar before. To see the locked end he opens the page in a private window with the password.
2. Edit mode always shows the open end with the row, locked site or not. The editor draws the page as it is when the site is open.
3. One page of photos on a locked site: the empty line where the arrows would be keeps its room over it, so the dot rests that room plus 16px under the last photo, not 16px. Accepted; the spec line above now says so.
4. If the store gives no answer, the page counts the site as open, as the bar already does, and shows the row. Not changed here.
5. An open site with no arrows (one page, no photos, or the Flickr button): the row sits the same distance under whatever is last.
6. The dot and the right arrow at 320px: measured 2px apart with the count at its set width. The roll holds 300 photos at most, 25 pages, so the count never grows past "25 / 25", which fits that width. Not tested by a browser test; on the eyeball list.

## Where

- `components/PhotographyPage.tsx`: `data-closed` on the main, the row.
- `app/globals.css`: "Photography" (the end), and one rule in the index's own section for a row with no number.
- `tests/site/photography.test.ts`.
