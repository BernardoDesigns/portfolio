# Direction: Board-formed (portfolio)

## Mood

A concrete elevation poured at poster scale, where block capitals carry the load, mono lettering sits on them like the stamp a formwork board left behind, and a sketchbook grain shows through the grey.

## Palette

- #D8D7D1 Poured grey | only on: the page ground, the theme switch's track fill, the sign-in dialog's ground, the editor bar's 1px outline and its page menu's, their dividers and a pressed mark's 1px outline, the 1px line outside a block frame's outline, handle and points, the 1px line outside the add line's "+", the picker's and the settings popover's 1px outline, the picker's filter field's 1px underline, the popover text fields' 1px outline, the checkbox's 1px outline and its checked fill, the picker's highlighted row's fill, the 1px line at the edge of a block's focus ring, Publish's full fill, a bar or menu control's fill under the pointer, a disabled Publish's 1px outline and its label at 40 percent opacity, a disabled bar or menu control's type at 40 percent opacity, the focus ring on the editor bar and its page menu and on the picker's and the popover's fields, the video button's fill, the before and after grip, and the 1px lines beside the handle's line, and type and icons that sit on an Ink fill (places given for the light theme).
- #111110 Ink | only on: all other type, the social icons, the error icon, the theme switch's 1px pill outline and its moon, the button's 1px outline, the before and after handle's line and its grip's outline, the 6px slab rules, the slab fill under pointer or keyboard focus, the button's and icon link's fill under pointer, the sign-in dialog's backdrop veil at 40 percent opacity, the sign-in button's fill at rest, a disabled or waiting editor control at 40 percent opacity, the case study header wall, the activity facade's day label, the editor bar's fill and its page menu's, a block frame's 2px outline, drag handle and corner points, the add line's 2px line, the add button's fill, the picker's and the settings popover's fill, type on the picker's highlighted row, a block's 2px focus ring inside its edge, type on Publish's fill and on a bar or menu control's fill under the pointer, the focus ring on a bar or menu control that sits on Poured grey and on the checked checkbox, the 2px focus and selection outlines, the activity windows at 22, 48, 74 or 100 percent opacity, the 1px outline at 25 percent opacity on every activity window, and the formwork seams at 9 percent opacity (places given for the light theme).

## Type

- Anton | job: the name on home as the mast, page headings, section titles, index row numbers and titles, metric values, and the case study title | limits: capitals only, 36px or larger, the mast on two stacked lines at 13.5 percent of the viewport width, no smaller than 64px and no larger than 230px, line height 0.82 on the mast, 0.9 on every slab heading and when lines stack as a statement, and 1 on index rows, flush left on a formwork seam, never a sentence, a hash, a date, a city or an email address, and never in the editor chrome.
- Archivo at regular width | job: the home sentence and running sentences, meaning case study paragraphs, the /work intro and the /contact note | limits: 22px to 32px for the home sentence and 16px to 22px everywhere else, weight 400, italic (a real Archivo Italic file, never slanted by the browser) for titles of works and terms, 600 for emphasis, sentence case, flush left on a formwork seam, never a heading, a title or a label.
- JetBrains Mono | job: code, hashes, dates, the index row's year, the client, role, year and tag fields, a fourth-level heading, captions, navigation and footer labels, the email address, the activity facade's caption and day labels, error messages, and every word of the editor chrome | limits: 12px to 16px, weight 400 or 700, flush left, never a paragraph of case study text, except inline code inside reading text follows its paragraph at 0.9em and may pass 16px.

## Light and motion

- An element comes forward by trading the two colors (Ink fill, Poured grey type), never by a shadow, a glow or a blur.
- Light is the default look: with no saved choice the theme follows the operating system's setting, and it is light where the system states none.
- The dark theme trades the two colors in every place the palette names and changes nothing else.
- The theme switch sits in the top row of every public page, flush with the right edge of the content width: a 34 by 19px pill with a 1px Ink outline and a Poured grey track, holding one moon, filled and at the left end in light, outlined and at the right end in dark, inside a 44 by 44px hit area.
- A click, a tap, Space or Enter on the theme switch sets the other theme, saves the choice in the browser, and from then on the saved choice wins over the operating system's setting on every visit.
- On that press the moon slides 15px to the opposite end of the pill while the filled moon and the outlined moon crossfade, in 320ms on cubic-bezier(0.7, 0, 0.2, 1), and the theme is set before first paint so the moon never moves on load.
- The ground of every public page carries one grain tile on a fixed layer above the ground and below all type and images, multiplied at 14 percent opacity over the light ground and screened at 10 percent opacity over the dark ground, both starting values until Bernardo has seen the first render.
- The grain tile is a stand-in, a 320px fractal noise tile as in round 1, until Bernardo sends a sketchbook scan, and then it is baked from that scan.
- The editor chrome's panels and bars carry no grain.
- An error is said in words beside an Ink error icon, in the editor chrome and on the public pages, and never by color alone.
- An index row's slab fill rises from the row's bottom edge to its top edge, the row's own height, in 320ms on cubic-bezier(0.7, 0, 0.2, 1), on pointer hover and on keyboard focus.
- On opening a case study, the filled index row travels straight up to the top edge of the case study page's main content and becomes the case study's header wall, an Ink fill the full content width with the title in Poured grey, in 320ms on the same curve.
- Where the browser has no View Transition API, or the build session finds the installed Next.js does not support it, the case study opens by plain navigation with its header wall already in place.
- An activity window's day label appears and leaves with no fade and no travel, on pointer hover, on tap, and as the arrow keys step from day to day.
- A loop video plays only while at least half of it is in view and after the visitor's first scroll, pointer or key input, so one in view on load waits; it pauses when it leaves view, a pause by the visitor holds until they press Play, and under prefers-reduced-motion it is its poster alone.
- A before and after divider follows the pointer with no easing, and steps on a key with no travel.
- Scroll-linked motion maps scroll position to progress linearly, with no easing curve and no smoothing library on top of the browser's own scroll.
- Under prefers-reduced-motion nothing travels: a slab fill is an instant color trade, the moon changes ends with no slide and no crossfade, the case study opens with its header wall already in place, and a scroll-linked sequence shows each step whole with no in-between frames.
- Motion stack: CSS transitions and CSS animations, CSS scroll-driven animations for scroll-linked sequences, and the View Transition API for the index row's lift into the header wall, confirmed against node_modules/next/dist/docs by the build session before use, with script only reading the pointer and keys, reading the editor bar's content width and its scrolling strip, and saving the theme | checked: CSS transitions, CSS animations | partly checked: CSS scroll-driven animations (easing yes, duration no) | filmed only: the View Transition API lift, until the motion audit is shown to read it

## Motifs

- The slab: a 6px Ink rule the full width of its column, above every index row, every page heading, every section title and the footer, and below the last index row, which on /work thickens into the row's fill and then into the case study's header wall.
- The seam: 1px vertical lines one column apart, where a column is one twelfth of the content width and one line sits on the content's left edge, so 13 of them divide the content into 12 columns and the same lines repeat at that pitch past both content edges out to both window edges, drawn on one fixed layer the size of the viewport, above the grain and below all type and images, visible from top to bottom on home, /work, /work/[slug] and /contact, with every line of type and every image starting on one.
- The content frame: on home, /work, /work/[slug] and /contact the content is at most 1280px wide and centered in the window, with clamp(20px, 6vw, 96px) between it and each window edge, set by one shared rule, so the seams are the only thing drawn in that margin.
- The columns: from 700px wide the case study's title type, client, role and year, reading text, section titles and inline images sit on columns 2 to 9, a quote on columns 3 to 9, a wide image on columns 1 to 10, and the header wall's fill, the cover, full images, galleries, videos, before and afters, metrics and dividers on columns 1 to 12, and under 700px everything sits on columns 1 to 12.
- The placed block: from 768px wide a text, image or video block that carries a start column and a span sits on those columns in place of the ones above, beside the block before it when it starts to the right of that block and overlaps nothing in its row and on a new row otherwise, and under 768px its start and span are ignored.
- The window: a square cell in a 7-row grid, one column per week for the last 53 weeks with a 2px gap, where each cell is one real day of Bernardo's GitHub contributions, outlined always and filled at 22, 48, 74 or 100 percent for GitHub's contribution levels 1 to 4, recurring as the activity facade under the home sentence and as the step marker of a scroll-linked sequence.

## Editor chrome

- One floating bar at a time, fixed at the top center of the viewport: an Ink fill, Poured grey type and a 1px outline in the other token, traded in dark. It has no shadow and no grain, and it is never joined by a second bar.
- The bar has four modes: page, text, image and block. A change of mode changes the one bar in place, its width moving in 320ms on cubic-bezier(0.7, 0, 0.2, 1), and with no movement under prefers-reduced-motion.
- Controls sit in groups divided by 1px Poured grey rules, and in text mode each kind of mark is its own group. Where the bar is too narrow the controls scroll and snap, the strip shows a control whole or not at all, and a small chevron in a solid cell between the strip and the pinned end (the save status, Publish or Done) points the way there is more, with no fade or gradient. The chevron is a hint and not a control.
- Publish is the only control with a full traded fill. When it is disabled it drops the fill and shows its label at 40 percent inside a 1px Poured grey outline, so no control shows a faded fill. Every other control comes forward under the pointer by trading the two colors, and a mark that is on wears a 1px Poured grey outline.
- On the bar the focus ring is Poured grey, drawn inside the control. Where a control's fill is Poured grey it is Ink.
- The page menu hangs under the bar in the same Ink fill and outline, and asks in words before it deletes anything.
- A selected block wears a frame: a 2px Ink outline outside its box, a drag handle on its left edge and four corner points, each with a 1px Poured grey line outside it, so the frame reads on the Ink header wall too. It sets only width and position and never covers the block's content.
- Chrome type is JetBrains Mono at 12px, 14px from 1024px wide, weight 400, and 700 on Publish. Every control has a 44 by 44px hit area.
- Under 768px the bar spans the viewport less the page margin, its controls scroll sideways in a strip, and the end beside the strip stays whole at the right: Done, or in page mode the save status with its Try again button and Publish. Nothing is drawn under that end.
- Script measures in the bar and never moves anything. It reads the width of what the bar holds and hands it to the stylesheet, which moves the bar there in 320ms, because CSS alone cannot move a width between two content-sized values. It also reads the strip's scroll position and its controls' edges to set the strip's width so it ends on a control's edge, and to say which way the chevron points. It never sets a scroll position: the stylesheet's scroll-snap rests the strip.
- Esc closes the top layer only and never throws page edits away.

## Never

- Never: a third color or any hue, so no GitHub green in the activity facade, no blue link, and no red error or green saved state in the editor chrome.
- Never: an index row, a page heading, a section title or the footer without a slab rule above it.
- Never: an activity window that is not a real day from GitHub, so no placeholder pattern, no random fill and no sample data on the public site.
- Never: motion that starts on its own, because everything that moves is moved by a scroll, a pointer, a key or a navigation.
- Never: an image whose left and right edges do not both sit on a formwork seam, except the inner edges of gallery images, which sit half a gap off the seam that runs through the gap.

## References

- https://benyamron.com | by: Ben Yamron | take: a landing that is one sentence, a row of social icons and a real GitHub contribution strip, with nothing else on it | not: the settings rail with its theme swatches, cursor styles and music toggle | seen: still
- https://github.com/BernardoDesigns/motion-lab | by: Bernardo (own rehearsal) | take: Anton block capitals on the 12-line seam grid, with the 6px slab rule over each section title and the two colors trading places between themes, as in the stills docs/refs/motion-lab-light.png and docs/refs/motion-lab-dark.png | not: the Lenis smoothing and the cursor follower section | seen: still
- https://github.com/BernardoDesigns/priority-map-demo | by: Bernardo | take: the light and dark switch, a 34 by 19px pill where one moon slides to the opposite end and trades filled for outlined, with the choice saved and winning over the system setting | not: its #959595 grey, its 350ms cubic-bezier(0.4, 0, 0.2, 1) timing and its dark default look | seen: live
- https://mobbin.com/screens/275489ba-59ec-4aef-bdd3-1d0974c0c3f4 | by: Framer | take: (editor chrome) a properties panel docked on the right that leaves the canvas alone | not: its own colors and typefaces | seen: still | superseded by S9
- https://mobbin.com/screens/bcee2624-60b6-49c2-b905-bf1bbafcb1d0 | by: Replit | take: (editor chrome) a save bar that counts unsaved changes in plain words, as in "Save 13 edits" | not: its own colors and typefaces | seen: still | superseded by S9
- https://mobbin.com/screens/8b3ae633-ddcf-4dde-822e-22396d9c04ac | by: Lovable | take: (editor chrome) the selected section wears its name as a label, with a small action bar beside it | not: its own colors and typefaces | seen: still | superseded by S9
- https://mobbin.com/screens/b51ced9f-370a-4219-96df-4b79214a3d82 | by: Outseta | take: (editor chrome) a block palette laid out as a grid, and a "Changes saved" status said in words | not: its own colors and typefaces, and any color used to signal the saved state | seen: still | superseded by S9

Only the theme switch was watched moving, so the facade's hover labels, empty-day lines and arrow-key stepping, the scrub story and the drag carousel take their behavior from the SPEC, not from a reference, and the motion-lab stills were taken at the top of the page, before its scrub story has played.
