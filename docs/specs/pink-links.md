# Pink links

Bernardo, Dec 29, 2026: "I want to make links stand out more, maybe its just using the pink from the cms publish button or an icon." From the sketch he picked "Pink words" with "Arrow on links that leave", then "Publish pink everywhere" on the card about the light theme.

## What a visitor sees

- A link in a case study's text is set in Marking pink (`--color-signal`), the same in light and dark, with a 1.5px underline 0.2em under the words. Under a mouse the underline is 3px.
- "A case study's text" is: a text block's paragraphs, lists and quotes, the header's summary, and the line under an embed that says where to open it. Home's bio is the same kind of text and takes the same rule.
- A link whose address starts with `http` (any letter case) and is not this site's own (`https://bernardodesigns.com`, `https://www.bernardodesigns.com`) ends in a small arrow up and to the right, 0.78em square, 0.18em after the last word, in the link's color. The arrow is not underlined.
- Under a mouse, with motion allowed, the arrow moves 0.12em up and right in one pour (320ms). On touch and under reduced motion it does not move.
- A link to a page on this site, written as a path, has no arrow. A mail link has no arrow.
- Keyboard focus is the site's 2px outline, unchanged.
- A visited link looks the same as one not visited.
- An underlined word that is not a link keeps the type color and a 1px underline.

## What does not change

- Header and footer icons, index rows, buttons, image links, the Figma Make button, the editor's chrome.
- The link's markup: the arrow is drawn by the stylesheet, so no stored study changes.
- In edit mode the text shows the same pink and arrow, since the canvas draws the page.

## Known and chosen

- Marking pink on Poured grey is 2.4:1, under WCAG AA's 4.5:1 for text. On Ink it is 5.4:1. He saw a darker pink (4.5:1) beside it and chose the Publish pink.
- `docs/direction.md` named Marking pink as the editor's only, and no hue on the public site. Both lines now name the link.

## Where

- `app/globals.css`, section "Links", in front of "Case study blocks".
- `tests/site/links.test.ts`.
