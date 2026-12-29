# C7a: images (upload, re-encode, private until published)

cms lane. Light ceremony: unit tests, one e2e slice, a code-only Critic, no screenshots (the upload controls are bare HTML; site styles them).

C7 is split in two stacked PRs to stay under the size cap. This one is images (items 1, 2 and 5). C7b (`docs/specs/media-vimeo.md`) adds Vimeo.

## Scope

1. **Upload route.** `POST /api/edit/media` (session re-checked first, like every `/api/edit*` route) takes form fields `slug` and `file`.
   - **The input:**
     - Refused over **8 MB**, with the size in words: "That file is 8.5 MB. Images can be up to 8 MB." MB is decimal (8,000,000 bytes), as Finder and Explorer show sizes. One rule in `lib/media/limits.ts`, shared by the editor and the route.
     - A body whose `Content-Length` is over the cap is refused before it's read. (A chunked body with no length is read, then checked. Browsers always send the length with a form.)
     - Its type is read from the file's own bytes (sharp), not its name or the browser's claim. Only JPEG, PNG, WebP, AVIF and GIF pass. Anything else (SVG, not an image) gets "That isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF."
     - An animated GIF or WebP keeps moving (Bernardo, Dec 26, 2026; before that every animation was refused, "the site shows stills"). Every frame, its timing and its loop count are re-encoded into one animated WebP, long edge at most 2560px, named `<hash>-anim.webp`. The name says it moves, so everything that follows from a name knows: its copies are `<hash>-anim-<w>.webp` (animated, smaller) and `<hash>-anim-still.webp` (the first frame). It has no AVIF: sharp writes no animated AVIF, and a still one would be picked first and stop the motion. `Picture` gives the still to a visitor whose device asks for less motion (`prefers-reduced-motion`), and the animation to everyone else. There is no pause control.
     - An animation whose frames together pass **200 megapixels** (width × height × frames) is refused (413) with its size and frame count in words. A GIF of one frame is a still like any other. An animated PNG is still refused (415), with "Export it as a GIF": sharp reads only its first frame; it is known by its `acTL` chunk before `IDAT`.
     - An animation has no Edit (crop, turn, light): an edit bakes one still image. The tool is disabled and the route answers 415 in words.
     - Over **100 megapixels** is refused (413) from the header, before decoding. A file whose header reads but whose pixels don't (an export cut short) gets 422, "That image couldn't be read all the way through. Try exporting it again."
   - **Re-encoding with sharp:**
     - turned upright from EXIF
     - long edge capped at **3840px** (2560px until Dec 29, 2026; pages still draw nothing wider than the 2560 copy), never enlarged
     - metadata dropped (EXIF, GPS)
   - **Output format:** WebP q85, except for flat PNGs.
     - **The rule:** a PNG input that re-encodes losslessly (PNG, compression 9) to **≤ 1 MB** at the capped size stays PNG.
     - Why that rule: flat images (UI screenshots, diagrams) compress losslessly to small files, and WebP's lossy ringing shows on their hard edges. Photos saved as PNG don't compress losslessly anywhere near 1 MB, so they go to WebP.
     - One measurable test, no colour counting.
   - **Stored** at `media/<slug>/<hash>.<ext>`. The hash is sha256 of the **output** (first 24 hex), so the same image uploaded twice is one file (Blob writes with `allowOverwrite`, which rewrites the same bytes). The private Blob store holds it in remote mode; `.data/media/` (or `STORE_FS_MEDIA_DIR`) holds it under `STORE=fs`.
   - **Answer:** `{ src, width, height }`, where width and height are the output's.
2. **Editor fields.** Image's `image`, Gallery's `images` and the header `cover` get an upload control in the side panel (`lib/puck/media-fields.tsx`, bare HTML).
   - Uploading fills `src`, `width` and `height` and says "Uploaded, W × H." The result lands on the value as it is when the upload finishes, so alt typed meanwhile stays. Only the newest pick lands.
   - A signed-out upload says "You've been signed out. Sign in again in another tab, then try again here."
   - `alt` is an optional text field (Bernardo, Dec 13 2026: not required to publish), with a plain hint tied to it: "Say what the image shows, for someone who can't see it." An upload also stores the file's own name as `name`, for the editor to show.
   - Gallery lists its images, each with "Remove image N", plus "Add an image". Each slot keeps a stable id, so an upload or a removal never remounts another slot's picker (its note, focus or upload in flight).
   - Only the client editor imports the controls, so `/work` bundles stay free of editor code (the postbuild check confirms it).
5. **Published media without Blob credentials: copy into the repo at publish.**
   - `src` is a site path from the first upload: `/media/<slug>/<hash>.<ext>`. It never changes.
   - **Draft:** the file lives in private Blob only. `next.config.ts` rewrites `/media/:slug/:name` to `GET /api/edit/media/:slug/:name`, which is signed-in only and reads the media store. A plain-array rewrite is tried after `public/` files, so it only applies when no published copy exists. Signed out, a draft's image answers 401.
   - **Publish (C8, not built here):** each `/media/<slug>/…` file the published doc references is committed to `public/media/<slug>/` in the same commit as the JSON. The deploy then serves it statically, and the rewrite never fires for it.
   - **Why this over a public Blob store:**
     - Public pages need no Blob credentials and make no Blob calls.
     - Media is versioned and rolls back with its content.
     - Draft images stay private.
     - No content rewrite at publish.
   - **The cost:** published images live in git. They're at most 8 MB in and much less out, and stored once per hash.

`next.config.ts` is now cms-owned (`AGENTS.md`); site asks for changes.

## Known limit

Vercel refuses a function request body over **4.5 MB** before the route runs. So on Vercel, files between 4.5 and 8 MB get a platform 413. The editor shows that as "That file is too big for the server to take. Try a smaller export." Making the full 8 MB work there means a direct-to-Blob client upload, processed server side. That's left for later.

## Tests

- `lib/media/__tests__/image.test.ts`:
  - the 3840 cap (2560 until Dec 29, 2026) and ratio, and no enlarging
  - the flat-PNG rule both ways
  - WebP and AVIF accepted
  - same input, same name and bytes
  - EXIF dropped
  - SVG and text refused in words; an animated GIF kept as an animated WebP with its frames, timing and loop; too heavy an animation refused with its size
  - over 8 MB refused with the size
- `lib/media/__tests__/routes.test.ts`:
  - upload stores under the hash and answers src/width/height
  - a duplicate is stored once
  - a renamed non-image is refused (415) and nothing is stored
  - too big gets 413 with the words
  - bad slug or missing file gets 400
  - signed out gets 401
  - serving works for the editor (type, `private` cache), gets 401 signed out, and 404s unknown or malformed names
- `e2e/gate/media.e2e.ts`:
  - signs in, uploads a 3000px JPEG as the cover
  - sees "Uploaded, 3840 × 2560." (a 4800px file; it was "2560 × 1707." for a 3000px one until Dec 29, 2026)
  - sees the WebP load on the canvas through the draft route
  - saves, reloads and it's still there
  - signed out, the image is 401
- The C4 recheck test finds both new routes on its own.

## Out of scope

Publishing and the copy to `public/` (C8). Vimeo (C7b). Pickers for BeforeAfter, the SEO image and the Video poster. Focal point editing. Deleting unused media.

## Size

Estimated together with C7b at about 360 counted lines × 1.0, over the stop, so it was split. C7a: 347 counted lines after two rounds of Critic fixes, 284 before them (351 counting `.env.example` and the `AGENTS.md` line). Tests, this spec, e2e, the lockfile and `vitest.config.mts` (test config) are left out.
