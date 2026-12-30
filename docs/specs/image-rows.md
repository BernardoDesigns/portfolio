# An image's row, the same in every block's settings

Bernardo, Dec 30, 2026, with the Before / after and Slide show settings menus:

> we need a way to replace an image or images that are in content blocks and we need to standardize how to remove images, visually let's lose the pill around the x... a simple x is enough.

Sketched three ways (docs/sketches/image-rows/). His pick, the same day: "I chose option 2 Row Opens".

## Before

Three menus, three answers. Slide show: an x in a pill, no way to replace one image. Before / after: the two images listed twice (order rows, then two "Replace file" fields), no remove. Image and an Embed's poster: "Replace file", no remove.

## What it is

One row for one image (`ImageRow`, lib/puck/image-rows.tsx), used by every block whose settings hold an image:

| Block | Rows | Grip | Seat named |
| --- | --- | --- | --- |
| Image | 1 | no | no |
| Slide show | 0 to 12 | yes, reorders | no |
| Before / after | 2, always | yes, swaps the two | Before, After |
| Embed (a Figma Make link only) | 1 | no | Poster |

Video has no image of its own (its poster comes from Vimeo) and is unchanged.

**A row with an image**, closed: the grip where there is one, a small picture, the name, a mark (+ closed, – open), and the x.

- [ ] Pressing the name opens the row. Open, it shows "Replace file" with the file's size in pixels, and the alt text field under it. Pressing the name again closes it. In a list, opening one row closes the other.
- [ ] Replace file swaps that image alone: its place, its caption and its alt text stay. An Image block whose new file has other proportions drops its cut box shape, as before.
- [ ] The x takes the image out at once, with no question. It is one history step: Undo brings the image back.
- [ ] The x is the cross alone: no border, no fill, on a 44px target. It is not `.editor-btn`, so the pill's rule never reaches it.
- [ ] The small picture is the narrowest copy already made for the image (an animation's still), never a new file.

**An empty seat**: the row reads "No image" (after the seat's name where it has one) with "Choose file". Under it, "Publish asks for this image." where Publish does (Image, Before / after), nothing for an Embed's poster.

- [ ] Taking an image out of a Slide show removes its row. Anywhere else the seat stays, empty. An Image block's and a Before / after's keep the size the image had, so the block's box on the page does not jump; an Embed's poster is left out of the block, as when never set.
- [ ] A row goes with its image, not its place: a move, a swap or an x on another row never drops a row's upload or lands it on another image, and an open row stays open through a move or swap.
- [ ] When a first file lands on a seat whose Choose file had focus, focus goes to the row's name. A landed upload says "Uploaded, 1200 × 800." under the row.
- [ ] An Image block with its image taken out is the empty slot it was when new. The block is not deleted.
- [ ] A Before / after always shows both rows, with their grips, also when both are empty.

**Uploads**

- [ ] An upload belongs to its row, open or closed: it lands after the row is closed. The row's foot is the progress line and the line under the row says how far it is. A failure says why there, with the error icon, and the row keeps what it had.
- [ ] The x during an upload drops that upload: it never lands.
- [ ] A file lands only on the image it was chosen for. If another image stands in the row when it arrives (an Undo put the list back while the file was on its way), the file is dropped, without a word.
- [ ] "Uploaded, 1200 × 800." is said only while that file is still the row's image.

Known and left: images are told apart by their file alone, so with both Before / after seats empty a file chosen for one, then a swap, lands in the other seat; an Embed's poster row left open when an Undo empties it shows the alt text alone until the menu is closed.

**From the image tools**

- [ ] The bar's Alt text and Replace image open the Image block's menu with its row open and that field in focus, as before. On a block with no image yet, the open row shows the alt text alone, so it can be typed while the first file is on its way.

**Focus**

- [ ] After the x: in a Slide show, the name of the row that took its place (or the last row; with none left, "Choose images"). On a seat that stays, its Choose file.

## Gestures

- [ ] An image row can be opened, emptied, refilled and, where it has a grip, moved.
  Mouse press: on the name opens or closes; on the x takes the image out; on Replace file or Choose file opens the file dialog; on the grip, a drag carries the row (Slide show: to another place; Before / after: onto the other row swaps them)
  Wheel: scrolls the list inside the menu when it is taller than its box, as the Slide show's list did before; nothing new, and what the page behind does at the list's end is the menu's own, unchanged here
  Trackpad swipe: the same as the wheel
  Trackpad pinch: nothing; the browser's own zoom
  One finger: a tap is a press; a drag on the grip carries the row; a drag elsewhere scrolls the list
  Two fingers: nothing; the browser's own zoom
  Keys: Tab reaches the grip, the name, the x, and in an open row Replace file and the alt text; Enter or Space on the name opens or closes; Enter or Space on the x takes the image out; Up and Down on a grip move the row (Before / after: the key toward the other row swaps); Escape closes the menu
  Tested by: browser tests for press, Enter, the x, Replace file, Choose file, the grip's keys and its drag events (slide-show, more-settings, before-after-batch, media, block-settings). A finger on a phone and a real drag are owed

## Words

- "Replace file", "Choose file": the file field's own.
- "No image": the empty seat. (The file field's "No image yet" stays in the kit.)
- "Publish asks for this image."
- "Remove <file name>": the x, to a screen reader.
- "Alt text for image 2 (optional)", "Alt text for the before image (optional)", "Alt text for the poster (optional)", "Alt text for the image (optional)". Placeholder: "Alt text (optional): what the image shows".

## Not in this

- The Photography page's roll: it is not a block menu and keeps its own x.
- Reordering by anything but the grip.
- A confirm before the x, a thumbnail that opens the larger view, editing the image from the row.
- Puck's own image field (`ImagePicker`), which no screen shows: it keeps the file field.

## Gap test

1. Does any stored block change? No. A removed image leaves `{ src: "", alt: "", width, height }`, which a draft already allows (a new block's image is that), and Publish already refuses. An Embed's poster is left out, as when never set.
2. Does a test still read the old fields? Searched every test for "Alt text", "Replace file", "Choose file", "Before image", "After image", "Poster image", "No image yet", `data-field`, `.editor-slide`, `.editor-file-row`: media, more-settings, slide-show and widget were brought over; block-settings, image-link and before-after-batch pass as written.
3. Does alt text get lost behind a closed row? The row opens in one press, and the bar's Alt text still lands on the field.
4. Does an empty image block lose its shape? No: the seat keeps the size the image had.
