# The menu under its block, and a file for an empty image block

Bernardo, Dec 30, 2026: "Bug: sometimes the menu bar doesn't appear underneath the selected content block. Feature request: I want to be able to click inside the square to select a file and drag and drop like the other content blocks".

## The bug

The menu is placed from a box read every frame: the field being typed in, or else the selected block's frame (`lib/puck/chrome.tsx`). Two ways that box was wrong, both reproduced in a browser on main before the fix:

1. **Top corner of the window.** The caret is in a block's field, the block is deleted from the menu, and Undo brings it back. The field typed in has left the page; the editor still held it, and a thing that is not on the page reads as a box of zeros. The menu came back at the window's top left, under nothing.
2. **Under the wrong block.** The caret is in a heading's field and Duplicate is pressed. The copy is the selected block, with the frame on it. The caret was still in the original, so the menu stayed under the original while its tools acted on the copy.

A third, seen on the way: a block moved by the menu's arrow past a tall block could land under the window's edge, and the menu with it.

### What it does now

- A field that has left the page is let go, and the menu folds until something is chosen.
- The block's tools sit under the field only while the field is in the selected block. With the frame on another block, they sit under the frame. Text tools stay with their text, as before; their marks act on it, and their Move, Duplicate and Delete act on the selected block, as on main.
- Duplicate lets the text go first. The copy is selected, the block's tools are under it, and Delete there takes the copy.
- After the menu's Move up, Move down or Duplicate, of one block or of several picked, the page goes just far enough to show the block (nearest edge, no animation). It does not move when the block is already in view.

## The feature

An Image block with no image takes a file where it is, as a Slide show and a Before / after do (`useBlockFiles`, `lib/puck/slide-files.tsx`).

### Gestures

| Gesture | Where | What happens |
| --- | --- | --- |
| Click (mouse) or tap | an empty image block that is not selected | Selects the block. No file is asked for. |
| Click or tap | inside the slot of a selected, empty image block | The file chooser opens. One file can be chosen. |
| Drag a file over | an image block | The block shows the drop highlight the other blocks show. |
| Drop one image file | an empty image block, selected or not | The file is sent; the block's progress line shows it; the image lands in the block. |
| Drop several | an empty image block | The first lands. The block says "Only 1 of N fit". |
| Drop a file | an image block that has an image | Nothing is replaced. The block says "This block has an image already. Replace it in Settings." |
| Drop a file that is not an image | an empty image block with nothing on its way | Nothing lands. The block names the file and the kinds it takes. |
| Click or tap | a filled image | As before: it selects the block. No file is asked for. |
| Enter or Space | the Tab stop of a selected, empty image block | The file chooser opens, as on a Slide show and a Before / after. The menu's "Upload image" still does too. |
| Drop a file on the block, or choose one from its slot | an empty image block with a file already on its way from a drop or the slot | Nothing is sent. The block says "An image is on its way to this block already." A file sent from the menu or Settings meanwhile is not held back: whichever lands first stays. |
| Hover | the slot | Nothing new. |

Touch has no file drag: on a phone the way in is the tap on the selected slot, or the menu's "Upload image".

### Words

The slot reads "Image", and on the canvas under it: "Drop an image here, or click to choose a file". The public page never draws a slot.

### What lands

As from Settings: alt text typed before the file lands is kept, and a box shape cut for a picture of other proportions is dropped so the new picture arrives whole. One step for Undo.

## Not in this build

- A drop that replaces an image already there. Settings' row does that.
- Video and Embed slots: they take a link, not a file.
- Typing in a field and pressing a block action inside a quarter second, then Undo, goes back too far (on main before this build; see this pull request's findings).
