# One edit mode on every page

Bernardo's rule (Dec 16, 2026): the CMS works the same on every page. Sheets: `portfolio/same-edit-mode/sketch.png` (the idea) and `sketch-round2-real-bar.png` (the bar, rendered from the kit, locked in site wide). A carry: the kit and the photography view are site lane, the rest cms, one PR.

## The rule

1. Cmd+Shift+E (Ctrl+Shift+E off a Mac) on a page opens that page's own editor: `/` to `/edit`, `/work/<slug>` to `/edit/work/<slug>`, `/photography` to `/edit/photography`. Any other page opens `/edit`.
2. In an editor the same key, or Page > Exit edit mode, returns to the page it edits, still signed in, once what was typed is kept. A save that failed stays and says why.
3. The bar is one component on every page. Its Publish button carries the page's state and nothing else does: Publish, Saving, Publishing, Published, Retry publish, Not saved · Retry. Folded, the dot is pink only with changes to publish. No page changes a signal.
4. To the button's left a case study has previews, undo, redo and Page. Home and photography have Page alone.
5. The Page menu holds Exit edit mode and Discard draft… on every page. Preview, Duplicate, History, Settings, All case studies and Delete stay on case studies.
6. Every edit saves to a draft. Nothing reaches the site until Publish. Each page keeps its own draft, so a Publish on one never lands another's edits.

## Photography in edit mode (`/edit/photography`)

| Element | How it is edited | Kept as |
| --- | --- | --- |
| Header | Typed in place. One line, 40 characters at most. Empty shows "Photography". | `site.json` `photography.heading` |
| Description | Typed in place. One line, 240 characters at most. Empty hides the line. | `photography.sentence` |
| Photo block width | Click the photos, drag either edge; it snaps to the 12 columns. Every photo follows. Under 700px the block is always full width. | `photography.placement { start, span }` |

- A missing key shows the page as it shipped: "Photography", "I notice things.", columns 3 to 10.
- The photos come from Flickr. In edit mode they are not links.
- Draft: `photography/draft.json` in the private store (`_photography.json` beside the fs drafts). Publish is one commit, "photography: publish", that lays the draft's fields over what `site.json` keeps.

## Home

- The loose Discard draft and Exit edit mode buttons become the Page menu.
- A save that fails turns the button to Not saved · Retry, as in a case study. A press saves again.

## Tests

- `lib/edit/__tests__/home.test.ts`: the photography draft (own draft, cleaning, refused columns, publish by field, discard alone).
- `lib/shortcut`: the key's path for each page.
- `e2e/gate`: home and photography leave by the menu and by the key; photography's three edits save, publish and show on the public page (throwaway content only).
- `tests/site`: the Page menu's short form, the Page-only bar, the photography view.

## Out of scope

Choosing, ordering or hiding photos (Flickr does that). Device previews and undo on home and photography. A heading longer than one line.
