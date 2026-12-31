# The share card

Bernardo, Dec 30, 2026, with a picture of LinkedIn's bare preview of his address: "I am trying to post my new site on linked in and this is the preview it brought up. Can we brand this? Have rand sketch some options", then "I think if we can standardize a preview image for all social platforms that will be best". From the sheet: "I like opt 4 print, but I want the top bar to extend the width of my name and for the square cut lets just use my B logo", "on the small card drop my url its unreadable", "Drop it everywhere" (his tap on the card that asked whether the address stays on the picture), "lets add my B logo in that space since it can be read on the small card", "and let's use the poured grey version", "match the color of my name and bar to the black of the B logo".

Sketch: `docs/sketches/share-card/` (the record, the pick's still, his settings). The sheet with all four options: https://claude.ai/artifact/7Nj5CeGGFtdNtcM4RsPxxo

## What was there

Every page's head held a title and the line "Portfolio, in progress.", and nothing else a platform reads: no picture, no Open Graph tags. A pasted address drew a bare card.

## What it does now

- Every public page names one picture in its head, `https://bernardodesigns.com/opengraph-image.jpg` with Next's stamp after it, as `og:image` and `twitter:image`, with its size (1200 by 630), its type and its words (`app/opengraph-image.alt.txt`: "Bernardo Garcia in block capitals under a thick rule, his B logo below, and a fingerprint beside them.").
- It answers to LinkedIn, X, Facebook, Slack and iMessage. It is a JPEG under 300 KB, because the grain makes a PNG of it close to 1 MB and WhatsApp is widely said to drop a heavy preview picture (not checked here).
- The picture, "Print", on Poured grey with the site's seams and grain: "BERNARDO / GARCIA" in Anton on two lines, flush left on the first seam, under a 6px slab exactly as wide as the name; his B logo under the name, 60px at the card's scale, on the same seam; the fingerprint (`public/fingerprint-mark.webp`) at the right, the card's full height less its margins, its ink in the middle of the room between the name and the card's right edge (Bernardo, Dec 30, 2026: "the print should be centered horizontally in its space.. its kind of floating to the left"; `render.mjs` measures the two gaps and stops if they differ by more than 1px). No title, no address, no other words.
- The name and the slab are the charcoal of the logo's disc, `#373737`, so the three read as one mark. The fingerprint, the seams and the grain stay Ink, as on the site.
- The card is drawn at 600 by 315 with the site's own sizes (a 6px slab, 1px seams, the 320px grain tile) and saved at twice that. `tools/share-card/card.html` is the drawing and `tools/share-card/render.mjs` saves it as `app/opengraph-image.jpg`. The picture is committed: nothing is drawn at build time or on a request.
- The words a platform prints under the picture: title "Bernardo Garcia", site name "Bernardo Garcia", and as the description the first sentence of home's own, "I’m a principal product designer shaping concepts into code using the latest technologies." The same sentence replaces "Portfolio, in progress." as every page's description.
- X is told to show the picture large (`summary_large_image`).
- One card for every page: home, the work list, each case study, photography, the 404, Under construction and the password pages all name the same picture and the same words. A page's own browser title is unchanged.

## What does not change

- No page's look. No stored content. The icons (`app/icon.png`, `app/apple-icon.png`) are as they were: they are already the B logo, and they are what an app shows where it asks for a square of the site's own.
- The proxy: `/opengraph-image.jpg` ends in `.jpg`, which the proxy's matcher already leaves alone, so the picture is served while the whole site is locked.

## Known and chosen

- A page hands a platform one picture. Where an app cuts its own square from the middle of it, the cut shows parts of the name and the print, not the logo. He asked for the logo as the square; told on the sheet and in the thread that it shows only where an app asks for a square of the site's own.
- While the whole site is locked every public address answers 503 with the Under construction page. Its head carries the same tags. Whether a platform reads the head of a 503 is the platform's call: LinkedIn showed the title from one on Dec 30, 2026. Not changed here.
- A page that sets `openGraph` or `twitter` of its own would replace the root's whole object and lose these words. None does, and `tests/site/share-card.test.ts` fails if one starts to.
- A study's link shows "Bernardo Garcia" as the card's title, not the study's. A card for each study is a later build (the sheet's "Header" option was drawn with that in mind).
- A platform keeps the card it read first. After this is live, LinkedIn's Post Inspector reads the address again.
- The charcoal is not one of the direction's two colors. It is the logo's own, which already keeps its colors on the site, and it is used only on this picture. `docs/direction.md` gets a line for it under Motifs in a pull request of its own, once the open one that holds that file (367) has merged.
- The description is the quoted sentence, fixed in `app/layout.tsx`. An edit to home's sentence in the CMS does not move it.

## Gap test (Dec 30, 2026: 4 gaps, 4 answered)

Run after the build was drawn, because his picks arrived while it was being made. The answers are the builder's picks, not Bernardo's: he was not asked.

1. Which apps, and how heavy may the picture be? LinkedIn, X, Facebook, Slack and iMessage, and a JPEG under 300 KB so a weight limit elsewhere is not the thing that fails. The dry run would have kept the PNG; the lighter file was taken instead.
2. Does the direction get a line for the card's charcoal and its fingerprint? Yes, one line under Motifs, in a pull request of its own after 367 (it holds that file).
3. Does the description follow home's sentence when he edits it? No, it is fixed. Written above.
4. What do the picture's own words say? Written above.

## Where

- `app/layout.tsx` (the metadata), `app/opengraph-image.jpg`, `app/opengraph-image.alt.txt`.- `tools/share-card/card.html`, `tools/share-card/render.mjs`.
- `tests/site/share-card.test.ts`, `e2e/gate/share-card.e2e.ts`.
