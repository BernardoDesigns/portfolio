# Image link: a clickable image

cms lane. Light ceremony: unit tests, one e2e, a code-only Critic, no screenshots. Rendering is the site lane, see "For the site window".

Bernardo asked for it on Dec 12: "i want the clickable image functionality".

## Promises

1. **An Image can store one link, and old studies don't change.** The Image block takes an optional `link: string`. It passes the same rule as links in text (`isSafeHref` in `lib/content/urls.ts`): an http or https URL, a `mailto:` address, or a path on this site. A missing or empty link means the image isn't a link, exactly as today. So no stored study changes, and the schema version stays 1.
   - An empty link is never refused, in either mode.
   - Anything else, including `javascript:`, `data:`, `//other.host` and a bare `example.com`, is refused by both the draft and the publish schema, with the field named.
   - Galleries' images are out of scope: a Gallery refuses a `link`.
2. **The image's settings have a Link field, after Caption.**
   - Only an address that passes the rule lands on the block. It saves and undoes like any edit.
   - An address that doesn't pass stays in the field with the reason in words, the same sentence as the text link layer: "Use an http or https address, a mailto: address, or a path on this site." The field gets `aria-invalid` and is described by that sentence. There's no colour of its own; the site styles `[aria-invalid]` if it wants.
   - Meanwhile the block keeps the link it had, so a half-typed or bad address never blocks a draft save.
   - Emptied, the link is left out of the block.
   - Known edge: while the field shows a refused address, an undo restores the block's link but the field keeps the refused text until it's fixed or the popover reopens.
3. **Nothing new reaches public pages from the editor.** The field lives in `lib/puck/settings.tsx`, which only the editor loads. The public page gets `link` as data through Puck's Render, and nothing else.

## For the site window

The contract. Nothing here is built in the site lane by this PR.

- **Prop:** `components/blocks/Image.tsx` receives `link?: string` along with its other props, since `lib/puck/config.tsx` passes Image every prop. If Image ever becomes a client component, say so: the cms then passes `link` by name, as it does for Video. Absent or `""` means draw today's `figure` with no link.
- **Markup:** with a link, the image (the `BlockImg`) is wrapped in one `<a href={link}>`. The caption stays outside it, so the link's name is the image's alt text alone. If the alt is empty (a draft), the link is named by the caption, or failing that by "Open" and its host, path or address (built in `docs/specs/image-link-render.md`). Publish requires alt text, so that can only happen in a draft.
- **Where it opens:**
  - A site path (starts with `/`) opens in the same tab.
  - An http(s) address opens in a new tab with `target="_blank" rel="noreferrer"`.
  - `mailto:` stays in the same tab.
- **Focus and hover:** the normal focus ring on the link, around the image, the same as other links. No hover effect is required.
- **No editor JS on public pages:** a plain `<a>`, no click handler, no script.
- **Editor canvas:** the canvas renders the same block. There, a click must select the block, not follow the link. The cleanest way is to skip the anchor when Puck's `puck.isEditing` is true (Image already receives the `puck` prop). Stopping the anchor's default inside `.editor-block` also works, because a press on the block already reaches `BlockFrame`'s select.
- **Kit ask:** a "Link" button in the bar's image mode, next to Caption, that opens the popover at the Link field the way Alt text and Caption do. The cms would then add `"link"` to `FieldAsked` and to the bar's action handler. It's not built here.

## Tests

- `lib/content/__tests__/image-link.test.ts`, in both modes:
  - taken: https, http, mailto, a site path with a hash, and empty
  - refused, naming the field: `javascript:` (also mixed case and with a tab), `data:`, `//host`, `/\host`, a bare domain, `ftp:`
  - a Gallery can't take a link
- `e2e/gate/image-link.e2e.ts`, on a throwaway made with New and deleted at the end:
  - `javascript:alert(1)` shows the refusal and `aria-invalid`. The draft still saves, and after a reload the field is empty.
  - `/work/elsewhere` saves and is kept after a reload.
  - `//other.site/x` typed over it is refused, and after a reload the link is still `/work/elsewhere`.
  - Emptied, it saves and is gone after a reload.

## Out of scope

Rendering (site lane). Links on Gallery images. Checking that a site path exists (no other link is checked either).
