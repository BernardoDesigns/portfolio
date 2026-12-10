# Direction: Board-formed (portfolio)

## Mood

A concrete elevation poured at poster scale, where block capitals carry the load, mono lettering sits on them like the stamp a formwork board left behind, and a sketchbook grain shows through the grey.

## Palette

- #D8D7D1 Poured grey | only on: the page ground, the editor chrome's panel and bar grounds, and type and icons that sit on an Ink fill (places given for the light theme).
- #111110 Ink | only on: all other type, the social icons, the 6px slab rules, the slab fill under pointer or keyboard focus, the case study header wall, the activity facade's day label, the editor chrome's 1px panel dividers, its selected-section label and its save bar, the 2px focus and selection outlines, the activity windows at 22, 48, 74 or 100 percent opacity, the empty window's 1px outline at 25 percent opacity, and the 12 formwork seams at 9 percent opacity (places given for the light theme).

## Type

- Anton | job: the home sentence, page headings, section titles, index row titles and the case study title | limits: capitals only, 36px or larger, line height 0.82 (0.9 when lines stack as a statement), flush left on a formwork seam, a home sentence of 20 words or fewer, never a paragraph, a hash, a date, a city or an email address, and never in the editor chrome.
- Archivo at regular width | job: running sentences, meaning case study paragraphs, the /work intro and the /contact note | limits: 16px to 22px, weight 400 with 600 for emphasis, sentence case, flush left on a formwork seam, never a heading, a title or a label.
- JetBrains Mono | job: code, hashes, dates, the client, role, year and tag fields, captions, navigation and footer labels, the email address, the activity facade's day labels, and every word of the editor chrome | limits: 12px to 16px, weight 400 or 700, flush left, never a paragraph of case study text.

## Light and motion

- An element comes forward by trading the two colors (Ink fill, Poured grey type), never by a shadow, a glow or a blur.
- The dark theme trades the two colors in every place the palette names, follows the operating system's setting, and has no switch on the page.
- The ground of every public page carries one sketchbook grain tile, baked from a scan of a real sketchbook sheet, on a fixed layer above the ground and below all type and images, multiplied at 14 percent opacity over the light ground and screened at 10 percent opacity over the dark ground.
- The editor chrome's panels and bars carry no grain.
- An index row's slab fill rises from the row's bottom edge to its top edge, the row's own height, in 320ms on cubic-bezier(0.7, 0, 0.2, 1), on pointer hover and on keyboard focus.
- On opening a case study, the filled index row travels straight up to the top edge of the case study page's main content and becomes the case study's header wall, an Ink fill the full content width with the title in Poured grey, in 320ms on the same curve.
- An activity window's day label appears and leaves with no fade and no travel, on pointer hover, on tap, and as the arrow keys step from day to day.
- Scroll-linked motion maps scroll position to progress linearly, with no easing curve and no smoothing library on top of the browser's own scroll.
- Under prefers-reduced-motion nothing travels: a slab fill is an instant color trade, the case study opens with its header wall already in place, and a scroll-linked sequence shows each step whole with no in-between frames.
- Motion stack: CSS transitions and CSS animations, CSS scroll-driven animations for scroll-linked sequences, and the View Transition API for the index row's lift into the header wall, with script only reading the pointer and keys | checked: CSS transitions, CSS animations | partly checked: CSS scroll-driven animations (easing yes, duration no) | filmed only: the View Transition API lift, until the motion audit is shown to read it

## Motifs

- The slab: a 6px Ink rule the full width of its column, above every index row, every page heading, every section title and the footer, and below the last index row, which on /work thickens into the row's fill and then into the case study's header wall.
- The seam: 12 vertical lines that divide the content width into equal columns, visible from top to bottom on home, /work, /work/[slug] and /contact, with every line of type and every image starting on one.
- The window: a square cell in a 7-row grid, one column per week, where each cell is one real day of Bernardo's GitHub contributions, filled at 22, 48, 74 or 100 percent for GitHub's contribution levels 1 to 4 or left as an outline when the day has none, recurring as the activity facade along the bottom edge of home and as the step marker of a scroll-linked sequence.

## Never

- Never: a third color or any hue, so no GitHub green in the activity facade, no blue link, and no red error or green saved state in the editor chrome.
- Never: an index row, a page heading, a section title or the footer without a slab rule above it.
- Never: an activity window that is not a real day from GitHub, so no placeholder pattern, no random fill and no sample data on the public site.
- Never: motion that starts on its own, because everything that moves is moved by a scroll, a pointer, a key or a navigation.
- Never: an image whose left and right edges do not both sit on a formwork seam.

## References

- https://benyamron.com | by: Ben Yamron | take: a landing that is one sentence, a row of social icons and a real GitHub contribution strip, with nothing else on it | not: the settings rail with its theme swatches, cursor styles and music toggle | seen: still
- https://github.com/BernardoDesigns/motion-lab | by: Bernardo Garcia (own rehearsal) | take: Anton block capitals on the 12-line seam grid, with the 6px slab rule over each section title and the two colors trading places between themes | not: the Lenis smoothing and the cursor follower section | seen: still
- https://mobbin.com/screens/275489ba-59ec-4aef-bdd3-1d0974c0c3f4 | by: Framer | take: (editor chrome) a properties panel docked on the right that leaves the canvas alone | not: its own colors and typefaces | seen: still
- https://mobbin.com/screens/bcee2624-60b6-49c2-b905-bf1bbafcb1d0 | by: Replit | take: (editor chrome) a save bar that counts unsaved changes in plain words, as in "Save 13 edits" | not: its own colors and typefaces | seen: still
- https://mobbin.com/screens/8b3ae633-ddcf-4dde-822e-22396d9c04ac | by: Lovable | take: (editor chrome) the selected section wears its name as a label, with a small action bar beside it | not: its own colors and typefaces | seen: still
- https://mobbin.com/screens/b51ced9f-370a-4219-96df-4b79214a3d82 | by: Outseta | take: (editor chrome) a block palette laid out as a grid, and a "Changes saved" status said in words | not: its own colors and typefaces, and any color used to signal the saved state | seen: still

Every reference comes from docs/admire.md and was judged from a still or from source, so the facade's hover labels, empty-day lines and arrow-key stepping, the scrub story and the drag carousel take their behavior from the SPEC, not from a reference.
