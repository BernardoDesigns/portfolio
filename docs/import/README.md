# Case study import sources (C10)

One-time sources for the C10 import. Pulled from Bernardo's Claude deck artifacts on Dec 11 2026, because Claude Code on the Mac can't open claude.ai links. Remove this folder once every study is imported and Bernardo has signed off.

## Launch list (order = `/work` order)

| # | Slug | Visible | Source deck(s) in `decks/` |
| --- | --- | --- | --- |
| 1 | casetext-ai-research | show | `ai-legal-tech` Act 1 (main story), fill gaps from `casetext` |
| 2 | atelier | show | none. New page, written later with Bernardo. Import a shell only. |
| 3 | humblebundle | show | `humblebundle` |
| 4 | smart-contracts | show | `ai-legal-tech` Act 2 (main story), fill gaps from `smart-contracts` (the "Cicero Case Study" deck) |
| 5 | design-priority-map | show | `design-priority-map` |
| 6 | gridspace-sift | show | `gridspace-sift` |
| 7 | digital-dividend | hidden | none. The live Squarespace page, https://www.bellwetherdesigns.io/projects/digital-dividend (text, and its images at full size as PNG) |
| - | murmur-brand-health | hidden | none yet. Shell only. |
| - | design-system-poc | hidden | none yet. Shell only. |

`ai-legal-tech` is the newest telling of the legal work. Where it and the older single decks disagree, it wins.

## What's in each deck folder

- `content.md`: every slide in deck order, text by element (`h2: ...`, `p .lede: ...`), image refs as `[image <asset_id>] alt: ...`, then the speaker notes. Most of the story lives in the speaker notes.
- `slides/<id>.html` + `deck.css` + `deck.json`: the raw slides. Some visuals are built in HTML/SVG, not images (tables, charts, timelines). Render those to images if a study needs them.

## Images

`assets.tsv` lists every image: deck, asset id, type, sha256, and the slides that use it (`UNUSED` = leftover in the deck, skip it). The originals live in Bernardo's Dropbox:

`/Users/bernardo/Library/CloudStorage/Dropbox/00 Active Projects/00 Bellwether Designs/03 Portfolio`

Match by sha256 (uploads were unchanged, so the hashes should match). Any image that doesn't match goes on a "pull by hand" list for Claude in the cloud thread, by asset id.

`image-matches.tsv` is the result: each used asset's original, as a path under the Portfolio folder, or `MISSING` (pull by hand), or `SKIP` (a third-party mark or slide decoration, never imported). Only 2 hashes matched: the deck uploads were downsized re-encodes. The rest were matched by pixels instead, the deck copy against every Dropbox image at 24×24 grayscale with the same aspect ratio. A match scores 3 or under (out of 255); everything else scored 13 or more.
