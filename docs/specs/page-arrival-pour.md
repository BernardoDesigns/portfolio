# The board pour behind a study that opens

Bernardo, Dec 30, 2026: "right now when you navigate between pages there is a beat where there's nothing on the screen and then the page loads.. what I would like is to see the vertical lines and concrete slabs animate in.. I think this would be a nice polish brand moment". From the first sketch: "I like the board pour direction alot but I want to keep the pour the same color as the selected theme", then "I only want the animation to happen in the background so you can still see the case study title slide in and the header block anchor animation" and "so the slabs pour, then the page loads as it does today.. we're just getting rid of that one beat where there is nothing on the page". From the second, with a picture of its controls: "I like these settings, let's build it".

Sketch: `docs/sketches/page-arrival/` (the page, its stills, his settings).

## What was there

Only a study opened from a row has a bare beat. The old page stands until the server answers. Then it drains over one pour (320ms), the headline starts 340ms after the page starts to change, and the rest of the header follows. In between, for about a quarter of a second, there is the ground, its grain and its seams and nothing else. Every other link swaps with no motion and has no such beat (filmed on a local build under a slow network, Dec 30, 2026).

## What it does now

When a navigation typed `case-open` puts a study on the page (a row on home, a row at a study's end, the phone dock's "Tap to open"):

- 14 boards pour down behind the page, one for each of the 12 columns and one for each gutter, the same boards as the phone menu's. They sit on the seams' level: above the grain, under all type and images.
- The pour starts in the frame the study takes the old page's place, as the old page starts to drain.
- The board nearest the press goes first, then one more every 50ms, spreading out from it. A keyboard's press counts as the middle of its link.
- A board takes 475ms on the pour curve (a pour and a quarter at his 380ms, the menu's own ratio), top to bottom.
- A board is the ground's own color in both themes. What shows it: the seams leave with the old page over one pour (320ms) and each board brings its own slice of them back, and a fresh board is 10 percent of the type color darker, then dries over 570ms once it is down (a pour and a half at 380ms).
- No rule rides the front of the pour.
- The last board is down 1125ms after the page starts to change and dry at 1695ms. Then the seams layer is exactly as it was.
- The drain, the headline's slide, the header's fade and the header anchor are untouched: same moments, same values. They play over the pour.
- Nothing is added to the wait and the view transition is no longer than today. The boards are plain animations on the page, so links under them stay live.

## Where it does not run

- Any other link, Back and Forward, a locked study's row (a full load).
- Under `prefers-reduced-motion: reduce`: nothing is marked and nothing pours.
- A browser with no typed view transitions: the study opens with no motion, as today.

## In edit mode

Bernardo, Dec 30, 2026, after seeing a hard cut in the editor: "the board animation that's supposed to play when navigating between pages is not playing", then "yes i want both in edit mode too".

- A study opened from a row in edit mode (the list on `/edit`, the rows at a study's end) pours the same 14 boards behind the study in the editor, at the same values, from under the row's press.
- There the row's page and the study's editor are two documents with a full load between them. The press crosses the load beside the note that plays the header in (`lib/edit/case-open.ts`), as a share of the window's width.
- The pour starts with the header, once the editor's page has its stylesheet. On the public page it starts 340ms before the headline; in the editor the drain is over before the load, so the two start together.
- As on the public page: only a row does it. A reload, Back, the edit key, an address opened cold, any other link and reduced motion pour nothing.
- The editor's page draws its seams from its `main`; they leave and come back with the boards the same way.

Gap test for this section (Dec 30, 2026, a fresh Builder on a dry run, after the code): 4 gaps. Bernardo was not asked; the answers are the builder's picks.

1. "New case study" and a row menu's Duplicate also open an editor from the list. Pick: they do not pour. Neither drains or plays the header in today, and only a row does it.
2. With a device preview on, a study's end rows sit in a page narrower than the window. Pick: the press is a share of that page's own width at both ends, so the first board is the one under the row.
3. The editor's stylesheet arrives after the header has played in. Pick: no pour once 1500ms have passed; boards behind a settled page would read as a glitch.
4. What proves it? Pick: the gate test in `e2e/gate/entry-and-pin.e2e.ts` (the row pressed off its middle, the first board under it, a reload pours nothing) and stills of the editor from a production build, light at 1280 and dark at 390. A study's end rows in the editor have no browser test.

## Differences from the sketch he approved

- The sketch started the headline 340ms after the drain ended. On the site it starts 340ms after the page starts to change, while the drain is ending. The build keeps the site's timing ("the page loads as it does today"), so the headline lands while more of the boards are still pouring than the sketch showed. The sketch in the folder is corrected to match.
- The sketch dried every board when the page landed. With the headline that early, the later boards would pour already dry and not show. Each board dries once it is down.
- The sketch drew the pour on every link. Only a study opened from a row has the bare beat, so only that gets it.

## Gap test

Run Dec 30, 2026 by a fresh Builder on a dry run, after the code was written (the build came first here, on his "let's build it"). 3 gaps. Bernardo was not asked: the answers are the builder's picks, each kept as an assumption in the pull request.

1. A window wider than the content and its margins: is each margin still one board, however wide? Pick: yes, 14 boards at every width, as the sketch he approved draws them and as the 1125ms counts. On a wide window a margin board carries the seams that cross it.
2. A pour still running (it lasts 1695ms) when the visitor leaves by a link or Back, or opens another study. Pick: it finishes behind whatever page is there and then leaves the seams as they were. Stopping it would snap the seams back in one frame. Another study opened from a row starts the pour over under the new press.
3. Which frames prove it? Pick: the sketch's four stops (arrive, pour, title, landed) on desktop light and phone dark, a film of the built page from a production build on desktop, wide and phone widths in both themes, reduced motion, and the gate browser test.

Known and left, from the Critic's read: a visitor who turns reduced motion on in the middle of a pour keeps the page's mark (nothing shows) until they turn it off, and then one pour replays.

## Where

- `components/BoardPour.tsx`, `components/board-pour.ts`: the layer, the place of the press, each board's turn, the mark on the page while it runs.
- `components/SiteFrame.tsx`: the layer, after the page. `app/(site)/work/[slug]/layout.tsx`: the start.
- `app/globals.css`: "The board pour", under the seams.
- `tests/site/board-pour.test.ts`, `e2e/gate/board-pour.e2e.ts`.
- Edit mode: `lib/edit/case-open.ts` (the press across the load, the start), `lib/puck/frames.tsx` (the layer in the editor's page), `lib/edit/__tests__/case-open.test.ts`, `e2e/gate/entry-and-pin.e2e.ts`.
- `docs/direction.md`: the case study opening line and the motion stack's script list.
