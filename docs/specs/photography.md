# Photography page (Flickr photostream)

A carry: the feed is cms lane (light: unit tests), the page is site lane (checked against the picked sketch), one PR.
Sketch sheet: `portfolio/photography/layout-sketches.png` in the project files, option A "Stacked", Bernardo's pick (Dec 16, 2026): the Squarespace look, one column, every photo the same width, the column centered on the page.

## What it is

- `/photography` shows Bernardo's latest public Flickr photos on the site, in place of the Squarespace Flickr block.
- Flickr's two dots in the site bar and the footer go to `/photography`, in the same tab. Its accessible name is "Photography".
- Every icon link to another site (GitHub, LinkedIn) opens in a new tab with `rel="noreferrer"`. Email opens in place.
- The page wears the case study's site bar and the shared footer.

## Feed (`lib/flickr/photos.ts`)

- `getFlickrPhotos(): Promise<FlickrPhoto[]>`, where a photo is `{ id, title, href, src, width, height, taken }`. It never throws.
- Source: Flickr's public feed for user `76783207@N05` (`photos_public.gne`, JSON). No key, no env var. It gives the latest 20 and no more.
- `width` and `height` come from the feed item's markup and are used as a ratio. `src` is the file's address without its size suffix; `photoSrcSet` names Flickr's 320, 640, 800 and 1024px sizes.
- An item is dropped unless its image is on Flickr's image host and its link is in the photostream.
- Cache: `"use cache"`, a good answer for `cacheLife("days")`, a failure for `"minutes"`.
- Not built: the whole stream (93 photos) or an album. Both need Flickr's API and a key.

## States

| State | What the visitor sees |
| --- | --- |
| Photos | The stack, newest first |
| No photos (the feed answers, the stream is empty) | "No photos on the roll right now." and the More on Flickr button |
| Feed down (no answer, not 2xx, not JSON, another shape, no readable item) | The snapshot in `content/fixtures/flickr-photos.json` (20 photos, taken 2026-12-16), retried within minutes |
| Slow load | Each photo's box holds its shape in the seam's tint from first paint, so nothing moves when the file lands. The first two load at once, the rest as they near the view |
| A file that never arrives | Its box stays, with its alt text |

## Layout

- One column, centered on the page: columns 3 to 10 from 700px, all 12 under it. The heading, the sentence and the button keep it. The photos start there and can be set to other columns on `/edit/photography` (docs/specs/same-edit-mode.md).
- Heading "Photography" (Anton under a slab) and the sentence "I notice things.", until others are kept. The heading is sized to fit the column at every width, and a longer word is set smaller.
- `components/PhotographyPage.tsx` draws the page for both the public route and edit mode.
- Every photo is the column's width and keeps its own shape, never cropped, so a tall photo is taller than the screen. A set 24px gutter between photos.
- No caption. A photo links to its Flickr page in a new tab and wears a solid 2px outline under the pointer. Alt text is its title, or "Photo taken May 2026".
- Last: a "More on Flickr" button to the photostream, new tab.
- No motion.

## Tests

- `lib/flickr/__tests__/photos.test.ts`: request, shape, the 20 cap, host check, empty stream, each failure gives the snapshot, sizes.
- `tests/site/photography.test.ts`: month label, the held box, the empty line, the one centered column.
- `tests/site/foundations.test.ts`: which icon links open a new tab.

## Out of scope

A lightbox on the site. The Squarespace page's Erwitt quote. Refreshing the snapshot on a schedule. A "(opens in a new tab)" hint in the accessible names.
