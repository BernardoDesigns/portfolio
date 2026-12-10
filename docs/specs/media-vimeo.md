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
     - anything else, no answer within 8 s, or an answer that isn't oEmbed JSON: 502, "Vimeo didn't answer. Try again in a minute."
   - The id is the first all-digit path segment, since an unlisted hash after it can be all digits too. Showcases, albums, groups and channels can be numbered too, so there it's found by position: after `video` (showcase, album), after `videos` (groups), or the segment after the channel's name.
   - **Video field in the editor:**
     - `vimeoUrl` becomes a "Vimeo link" field. It's kept as typed until Enter or leaving the field, so there's no lookup per keystroke ("Press Enter to look it up.").
     - A committed link is looked up first ("Looking it up…"), then:
       - found: the field stores the full `https://vimeo.com/<id>[/<hash>]` link (a bare id would fail the schema), and `resolveData` fills `videoId`, `hash`, `aspect` (4 decimals) and `poster` (the thumbnail, with its size).
       - refused: the refusal shows under the field, and the typed link stays in the field only. The block is left as it was, so the draft still saves.
     - Only the newest commit lands, and none once the field is gone. Puck's `onChange` writes to whichever block is selected when it's called, so a lookup still out after another block is selected is dropped. Text typed after a commit stays in the field.
     - A stored link is only read (to show "Found: “…”"), never rewritten. Selecting or loading a block changes nothing, so a poster set by hand stays until a different video is committed. Committing the link that's already there changes nothing either.
     - Signed out, the field says the same sentence as an upload: "You've been signed out. Sign in again in another tab, then try again here."
4. **Cache, and never from public pages.**
   - The oEmbed call is a `"use cache"` function. A video's answer revalidates daily (`cacheLife("days")`), and a refusal every minute (`"minutes"`). Both are stale-while-revalidate, so a video made public shows up on the second try after a minute. The default cache is in memory per server instance, so on Vercel it's best effort. Refusals are returned, not thrown: an error thrown from a cached function loses its type.
   - The editor also shares one lookup per link per session between the field and `resolveData`.
   - Public pages read the stored props only. A unit test checks that nothing but the editor's route imports `lib/media/vimeo`.
   - The poster is the `i.vimeocdn.com` thumbnail URL (https, so the schema takes it). The visitor's browser loads it, the same way it loads the player. No server calls Vimeo for a public page.

`VIMEO_OEMBED_FAKE=1` (gate e2e only, ignored on Vercel) answers from a fixture: the sample 201476928 and a second video 76979871, and "not found" for anything else. CI never calls Vimeo.

## Tests

- `lib/media/__tests__/vimeo.test.ts`:
  - The link forms read, and non-Vimeo links (YouTube, `vimeo.com/about`, `javascript:`, a lookalike host) are refused.
  - The route answers from the real oEmbed shape (no token, `width=1280`, size from the thumbnail).
  - Private 403 and missing 404 get their words; no answer gets 502; a non-Vimeo link makes no call; signed out gets 401.
  - The fake answers only its two videos, offline, and is ignored with `VERCEL_ENV=production`.
  - Only the editor's route imports the module.
- `e2e/gate/media.e2e.ts` (after the cover upload):
  - Selects the Video block, sees "Found: “Sample video (faked)”", and the hand-set poster is still there.
  - Pastes the second video's bare id and presses Enter: the canvas poster becomes its thumbnail at 800px, the field reads the full link, and the draft saves.
  - Then a video the fake doesn't know: the refusal shows, the poster stays, and the draft still saves. After a reload, the stored link and poster are the second video's.

## Out of scope

Copying the poster into the media store (it could follow C7a's publish path later, if hotlinking i.vimeocdn.com becomes a concern). Vimeo's private or domain-restricted videos (the account doesn't use them). Publishing (C8).

## Size

C7b: 191 counted lines after three rounds of Critic fixes, 154 before (197 counting `.env.example`), measured against C7a's branch. Tests, this spec, e2e and the playwright config are left out. C7a + C7b: 538, the reason for the split.
