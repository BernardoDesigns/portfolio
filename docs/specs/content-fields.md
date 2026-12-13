# C11: content fields

New fields in the content model for the home hero and the case study header. Data and bare render only: the site lane styles them, and the settings popover gives them a home in the editor later.

## Scope

1. **Site settings** (`content/site.json`, `lib/content/site.ts`). A new published JSON for site-wide settings, read from the repo at build time like the case studies. No editor UI and no draft for it.
   - `schemaVersion: 1`, and `reel`: an ordered list of clips for the home hero, each `{ src, poster, alt, studySlug? }`.
   - `src` and `poster` follow the one media rule the case studies use: an https URL or a site path, never embedded data.
   - `alt` may be empty (Dec 13 2026: alt text is optional everywhere). `studySlug`, when given, must be a public case study's slug, so a clip never links to a 404 or a hidden study.
   - The reel may be empty. The hero decides what an empty reel draws.
   - Sample value: one clip pointing at a stand-in, `public/samples/reel-stand-in.webm` (3 s, made for this) with its poster `reel-stand-in-poster.png`, linked to `sample-field-notes`. The real clips are picked with Bernardo later.
   - Loader for the site lane: `getSiteSettings()` from `@/lib/content/site`, typed `SiteSettings`. It throws a `ContentError` naming the field, like the case study reader, so a bad file fails the build rather than a page.
2. **Case study root props**, both optional:
   - `promise: { lead, rest }`. Two parts, so the header can set it two-tone. Short plain text, one line each.
   - `hoverLine`: one line of plain text.
   - Present isn't filled: `promise` may hold an empty part, even at the publish bar. The header shows what's there and skips an empty part.
3. **Metrics block:** optional `method`, a plain text footnote. It may hold line breaks; the bare render folds them into spaces, so the site lane decides whether they show.
4. **Migration.** None needed: every new field is optional, so every existing study, sample and draft is valid as it is, and `schemaVersion` stays 1. No value is written into an existing study or sample; the copy is written with Bernardo later.
   - Drafts: an empty `promise` part, `hoverLine` or `method` ("") always saves. A line break in a one-line field is refused at both bars, the way `anchor` refuses a bad pattern.
5. **Puck config:** the three fields join the model as stubs (no field UI), so the editor round-trips them. They get a visible home when the settings popover is wired.
6. **Bare render:** the Metrics block renders `method` under the list as a bare `<p><small>` (cms side, in `lib/puck/config.tsx`, so `components/blocks/Metrics` is untouched). `promise` and `hoverLine` are data only for now.
7. **Sweep** for wording left from the rule that Production never edits. Guards in the gate, `proxy.ts`, the media routes and the stores were checked: none blocks Production, and the `VERCEL_ENV` checks left (`storeMode`, the test password, the Vimeo fake) are right as they are. Wording fixed in the cms lane's own docs: `publish.md` (App key "Production at launch") and `stores.md` (Blob "Preview and Development only"), both marked as amended Dec 11. The `G9 … nothing is on production until launch` line in the site lane's specs is reported to the site window, not edited.

## Not in scope

- Field UI for any of these. Styling and placement (site lane).
- Any value for an existing study.

## Tests (proof)

- `lib/content/__tests__/site.test.ts`: the committed `content/site.json` passes and its site paths exist in `public/`; each clip's media rule (https, site path, `data:`, `javascript:`, `//host`); blank alt; bad, unknown and hidden `studySlug`; empty reel; unknown keys refused; a wrong or missing `schemaVersion`.
- `lib/content/__tests__/content.test.ts`: every study and the draft fixture still pass with the fields absent; `promise`, `hoverLine` and `method` accepted when filled, and when empty at the draft bar; a line break refused; `promise` with a missing part or an extra key refused.
- `lib/puck/__tests__/blocks.test.ts`: `method` renders under Metrics, and nothing extra renders when it's absent or empty.

## Size

Estimate about 90 counted lines. Stop 350, cap 400.
