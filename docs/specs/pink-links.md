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
- An underlined word that is not a link is not this build's: pull request 334 adds the underline mark and draws it. This build only makes sure a link no longer looks like one, by color.

## What does not change

- Header and footer icons, index rows, buttons, image links, the Figma Make button, the editor's chrome.
- The link's markup: the arrow is drawn by the stylesheet, so no stored study changes.
- In edit mode the text shows the same pink and arrow, since the canvas draws the page.

## Known and chosen

- Marking pink on Poured grey is 2.4:1, under WCAG AA's 4.5:1 for text. On Ink it is 5.4:1. He saw a darker pink (4.5:1) beside it and chose the Publish pink.
- `docs/direction.md` named Marking pink as the editor's only, and no hue on the public site. Both lines now name the link.

## Gap test (Dec 29, 2026: 8 gaps, 8 answered)

1. The underlined word. Answered above: it belongs to pull request 334.
2. Forced colors (Windows high contrast). The system sets the link's color and keeps the underline; the arrow, a masked fill, is not drawn. Accepted: the link still reads as a link.
3. Print. The site has no print styles and this adds none. The arrow may not print; the underline does.
4. This site's address in other forms. `http://` (no s) gets the arrow, and an address that only starts like the site's (`https://bernardodesigns.community`) gets none. Accepted: he types the links, and the site's own pages are written as paths.
5. The arrow at a line's end can wrap to the next line alone. Accepted for now; if he sees it, the fix is to draw it as padding on the link's last line.
6. A link in a heading inside a text block, or anywhere in the header, takes the same pink and an arrow at that size.
7. On touch the 3px underline can stay after a tap until the next tap. It did the same at 2px before this build; not changed.
8. The arrow says "another site", not "a new tab". A text link opens in the same tab, as before; the line under an embed opens a new one, as before.

## Where

- `app/globals.css`, section "Links", in front of "Case study blocks".
- `tests/site/links.test.ts`.
