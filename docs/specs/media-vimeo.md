# C7b: Vimeo (link in, id, aspect and poster out)

cms lane. Stacked on C7a (`docs/specs/media.md`). Light ceremony: unit tests, one e2e slice, a code-only Critic, no screenshots.

Vimeo account: Standard plan (owner to confirm the exact name). Videos are public, with no domain-level privacy. So the public oEmbed endpoint needs no token, and the embed works on any domain.

## Scope

3. **Lookup route.** `GET /api/edit/vimeo?link=…` (session re-checked first) answers `{ id, hash, title, width, height, thumbnail }`, or `{ error }` in words.
   - **Accepted links:**
     - a bare id
     - `vimeo.com/<id>`
     - channel links
     - `vimeo.com/<id>/<unlisted hash>`
     - `player.vimeo.com/video/<id>?h=<hash>`
   - Anything else gets 400, "That isn't a Vimeo link or video id.", with no call made.
   - **The call:** Vimeo's public oEmbed (`vimeo.com/api/oembed.json`, no token), with `width=1280` so the thumbnail is poster-sized (the default is 295px wide).
   - **Size:** `width`/`height` come from the thumbnail. Checked against the real answer for 201476928 on Dec 10: oEmbed's own `width`/`height` are the embed box (624×360 by default), not the frame. The thumbnails are 16:9, matching the hand-set 1.7778.
   - **Refusals:**
     - 404: "No public Vimeo video has that link. Check it, or make the video public."
     - 403: "That video's privacy settings don't let it be embedded here."
     - anything else, or no answer: 502, "Vimeo didn't answer. Try again in a minute."
   - **Video field in the editor:**
     - `vimeoUrl` becomes a "Vimeo link" field. It's kept as typed until Enter or leaving the field, so there's no lookup per keystroke.
     - Under the field, the video's title ("Found: “…”") or the refusal in words.
     - A new link fills `videoId`, `hash`, `aspect` (4 decimals) and `poster` (the thumbnail, with its size) through Puck's `resolveData`.
     - The field stores the full `https://vimeo.com/<id>[/<hash>]` link, since a bare id would fail the schema.
     - Not on load, so a poster set by hand stays until the link changes.
     - A failed lookup leaves the block as it was.
4. **Cache, and never from public pages.**
   - The oEmbed call is a `"use cache"` function: a video's answer is kept for a day (`cacheLife("days")`), a refusal for a minute (`"minutes"`), so a video made public shows up soon. Refusals are returned, not thrown: an error thrown from a cached function loses its type.
   - The editor also shares one lookup per link per session between the field and `resolveData`.
   - Public pages read the stored props only. A unit test checks that nothing but the editor's route imports `lib/media/vimeo`.
   - The poster is the `i.vimeocdn.com` thumbnail URL (https, so the schema takes it). The visitor's browser loads it, the same way it loads the player. No server calls Vimeo for a public page.

`VIMEO_OEMBED_FAKE=1` (gate e2e only, ignored on Vercel) answers from a fixture: the sample 201476928, and "not found" for anything else. CI never calls Vimeo.

## Tests

- `lib/media/__tests__/vimeo.test.ts`:
  - The link forms read, and non-Vimeo links (YouTube, `vimeo.com/about`, `javascript:`, a lookalike host) are refused.
  - The route answers from the real oEmbed shape (no token, `width=1280`, size from the thumbnail).
  - Private 403 and missing 404 get their words; no answer gets 502; a non-Vimeo link makes no call; signed out gets 401.
  - The fake answers only the sample, offline, and is ignored with `VERCEL_ENV=production`.
  - Only the editor's route imports the module.
- `e2e/gate/media.e2e.ts` (after the cover upload):
  - Selects the Video block and sees "Found: “Sample video (faked)”".
  - Pastes the bare id and presses Enter: the canvas poster becomes the thumbnail at 640px, the field reads the full link, and the draft saves.
  - Then a video the fake doesn't know: the refusal shows and the poster stays.

## Out of scope

Copying the poster into the media store (it could follow C7a's publish path later, if hotlinking i.vimeocdn.com becomes a concern). Vimeo's private or domain-restricted videos (the account doesn't use them). Publishing (C8).

## Size

C7b: 154 counted lines (160 counting `.env.example`), measured against C7a's branch. Tests, this spec, e2e and the playwright config are left out. C7a + C7b: 476, the reason for the split.
