# Sketch: image-rows

## Inputs

- User: Bernardo, editing a case study on his Mac, with a block selected whose image he wants to swap or take out
- Arrives from: a block's bar on the page in edit mode, Settings (or the image tools' Replace image and Alt text), signed in
- Options: 3
- Finish: polished
- Surface: a block's settings menu, the part that holds its images
- Real components: SettingsPopover, FileField, SlideList, PairOrder, ImagePicker
- Look: docs/direction.md
- Kind: interactive
- Sheet: https://claude.ai/artifact/WrJM53qArq95MHVRQFmeAr

## Life

- Arrive: the menu, one closed row per image: small picture, name, a plain x | next: press a name, press an x, drag a grip | feels: tidy
- Empty: a seat with no image reads "No image" with Choose file, and what Publish asks | next: choose a file | feels: plain
- First: a row pressed open: Replace file with the file's size, and its alt text | next: replace the file, type alt text, close it | feels: direct
- Crowded: a slide show of twelve: twelve closed rows that scroll inside the menu, one open at a time | next: scroll, open one, reorder | feels: calm
- Broken: an upload fails: the row keeps the image it had and says why under it, with the editor's error icon | next: choose again | feels: informed
- Return: the menu opened again later: every row closed, as left | next: the same | feels: familiar
Hardest: Empty, because a before and after with one side taken out must still say which seat is empty and what Publish asks, without a second list

## Jobs

- Image row | job: one image in a block's settings: which it is, take it out, open it | also on: every block that holds an image (Image, Slide show, Before / after, an Embed's poster) | never: a caption (typed on the page) or the block's other settings
- Plain x | job: takes that one image out, at once, undone by Undo | also on: every image row | never: deletes the block, never wears the pill
- Row's small picture | job: says which image the row is | also on: every row with an image | never: opens the larger view or edits the image

## Options

- opt-1 | structure: one line per image, everything on it: grip, name, Replace, x; alt text always under the line | assumes: a file's pixel size is not needed in the menu; long names are cut sooner
- opt-2 | structure: a closed row of grip, small picture, name and x; the name opens the row to Replace file, size and alt text, one open at a time | assumes: Replace one press deeper is fine; the menu loads small pictures; alt text hidden until a row is opened is not forgotten
- opt-3 | structure: tiles first, an x under each; the pressed tile's Replace file and alt text show below the tiles | assumes: tiles are dragged to reorder, a new gesture here; names matter less than pictures; the menu loads pictures
Shared: a plain x on a 44px target, Replace on every image, the same row in every block's menu, an empty seat that says "No image" with Choose file, removing at once with Undo to bring it back

## Existing UI

- SettingsPopover | from: components/editor/SettingsPopover.tsx | states: the Image, Slide show and Before / after menus as the running editor drew them on Dec 30, 2026 (today-image.html, today-slide-show.html, today-before-after.html), wearing the editor's own stylesheet
- FileField | from: components/editor/FileField.tsx | states: with a file ("Replace file"), inside those captures
- SlideList | from: lib/puck/settings.tsx | states: three images, inside the Slide show capture
- PairOrder | from: lib/puck/settings.tsx | states: both sides filled, inside the Before / after capture
- ImagePicker | from: lib/puck/media-fields.tsx | states: with a file, inside the Image and Before / after captures

## Pick

- Pick: opt-2
- Shot: pick-sheet.png | stop: Arrive
- Shot: pick-sheet.png | stop: Empty
- Shot: pick-sheet.png | stop: First
- Faked: Crowded | three images stand for twelve
- Faked: Broken | a failed upload is not drawn in the sketch
- Faked: Return | the sketch starts over on each load
- Source: index.html
- Setting: option = 2. Row opens
