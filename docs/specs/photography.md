# Photography page (Flickr photostream)

A carry: the feed is cms lane (light: unit tests), the page is site lane (checked against the picked sketch), one PR.
Sketch sheet: `portfolio/photography/layout-sketches.png` in the project files, option A "Stacked", Bernardo's pick (Dec 16, 2026): the Squarespace look, one column, every photo the same width, the column centered on the page.

## What it is

- `/photography` shows Bernardo's latest public Flickr photos on the site, in place of the Squarespace Flickr block.
- The camera in the site bar and the footer go to `/photography`, in the same tab. Its accessible name is "Photography".
- Every icon link to another site (GitHub, LinkedIn) opens in a new tab with `rel="noreferrer"`. Email opens in place.
- The page wears the case study's site bar and the shared footer.
- It ends with the case study's back-to-top dot, unchanged: shown once the page's header has left the window, holding the bottom right corner, parked in its band over the footer (Bernardo, Dec 26, 2026).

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

## Own photos (Dec 26, 2026)

Bernardo, Dec 26: "ditch flickr and go with my own storage", batch drag and drop upload, and the slide show's desktop arrows for pages. Sketch: sections 3 and 4 of the slide show sketch (project files, `ux-polish/slide-show/`).

- The roll is `photography.photos` in `content/site.json`: `{ src, alt, width, height, name? }`, 300 at most (`lib/content/photo-roll.ts`, cleaned by `cleanPhotos` in `lib/stores/types.ts`). Until the key exists the page shows the Flickr feed as before, so the page is never blank between the merge and his first Publish. An empty list is still his own roll.
- Storage is Vercel Blob, the media store uploads already use: an upload is cut once into AVIF and WebP widths and kept there under the reserved name `photography`. Publish writes only the list to site.json. The files never go into the repository, which is public and keeps every file it ever held. `/media/photography/<name>` serves a file to anyone only when the built site's roll shows that photo (`app/api/edit/media/[slug]/[name]/route.ts`), with a year's shared cache since a name is a hash of its bytes. Publish refuses if a file is missing. No Flickr request once the roll exists.
- Pages: 12 photos each (`PER_PAGE`). `/photography` is page 1, `/photography/N` the rest (`app/(site)/photography/[page]/page.tsx`), built ahead; an N past the end or under 2 is the 404. `RollPages` in `components/PhotoRoll.tsx`.
- Editor: `lib/edit/photo-roll-editor.tsx`. Drop or choose many files; they upload one after another and land first, in the order chosen. Grip to move (it follows the pointer itself, not the browser's drag and drop, and the page scrolls when a carried photo nears the window's top or bottom; Up and Down on the grip move it one place), an up arrow that sends a photo to the top (Bernardo, Dec 27, 2026), x to remove (asks first), a line of alt text per photo. Saves ride the page's draft like its heading.
- A removed photo's files stay in the store, private again once a build no longer shows them. Not built: captions, a larger view, a row of progress per file.
- Tests: `lib/content/__tests__/photo-roll.test.ts`, `tests/site/photography.test.ts`, `lib/edit/__tests__/home.test.ts` (draft and publish with files), `e2e/gate/photography-edit.e2e.ts` (the whole path in a browser).
- While the whole site is locked a photo's address shows a visitor the site's 404 page with a 404 (Bernardo's pick over a bare 503) (`proxy.ts`, which runs in front of the shared cache). The signed-in editor still gets it. A browser that already loaded a photo keeps its own copy.

### Send to top leaves you where you are (Dec 27, 2026)

Bernardo: "the user does not travel with the image so they can continue promoting images to the top". Send to top moves the photo, moves no focus to it, and holds the page: the photo after it stays where it stood in the window (for the last photo, the page keeps its scroll). The list opts out of the browser's scroll anchoring in the editor. Up and Down on a grip still take focus with the photo.

### Behind the password (Dec 27, 2026)

Bernardo: "I want to be able to lock the photography page behind the same password", "send someone a link to the photography page and give them the password to see that".

- "Hide this page…" in the photography editor's Page menu asks first, then works at once with no publish; "Show this page" is one press. While the page is hidden the menu also has "Copy link" (his ask, Dec 27, 13:56 ET), which copies the page's public address. His word: "lock" is kept for the whole site's lock on home (Dec 27, 13:39 ET). It was "Lock this page…" for one pull request. The mark is in the private store (`photosClosed`, `lib/edit/lock.ts`). It can't be hidden before the password for hidden pages is set. Since Dec 31, 2026 the menu's first line is "Set password for hidden pages…", the same line and the same one password as home's.
- While locked, `proxy.ts` sends `/photography` and `/photography/N` to `/photography/~N`. That page checks the visitor: first the hidden page ("Oopsie / Page hidden", `components/oopsie/HiddenPage.tsx`), whose "Enter password" link asks the same address with `?password=1` for the password screen ("Private photographs"); or the roll for a visitor with the password's cookie. Right password lands on the page asked for. Never cached, never indexed.
- A photo's own address is the site's 404 page without the cookie. The proxy believes the lock and the password's version for 15 seconds.
- One password and one cookie: whoever can open photography can open the locked studies, and the other way round. The lock question says so.
- The password opens the page through the whole site's lock (Bernardo, Dec 27, 13:34 ET: "it lets the entire site be locked but I can still send hidden and un hidden urls with the password to view just that page"). While the site is locked, the locked photography page and each locked case study still ask for the password and open with it; everything else is Under construction. Only pages he locked (his pick on a card). This replaces his earlier pick that day, "site lock wins".
- The Photography link in the header and footer stays as it is, with no lock mark (his word).
- The editor, signed in, always sees the page. The list of photo names and their descriptions in `content/site.json` stays in the repo; the photos themselves were never there.

