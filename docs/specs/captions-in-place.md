# Captions typed in place, centered

Bernardo, Dec 29, 2026: "i want this to be centered for image and video blocks too.. any things that needs a caption a caption should be centered and we also should stadardize how we add captions.. I think the most obvious way is how the current slide show handles it. once an image is uploaded, a blank add caption here (optional) field appears. if the user adds content to it, it becomes visible..if left with just the place holder text it doesnt show."

## What it does

- **One way to add a caption.** Image, Video, Embed and each slide of a Slide show take their caption from a field typed in place under the block, on the editor's canvas. Its placeholder reads "Add caption here (optional)".
- **When the field is there.** Once the block has what it shows: an image its file, a video its link and poster, an embed its link. An empty slot has no caption field. (A slide only exists once its image is uploaded.)
- **On the page.** A caption is drawn only when it says something. An empty one, or one of spaces only, is not on the page, and the placeholder never is.
- **Centered.** Every caption is centered under what it captions, each line of a long one too: Image, Video, Embed, Slide show.
- **No second place.** The Caption field leaves the Image and Embed Settings boxes, and the Caption tool leaves the image tools.

## What is stored

Nothing new. `caption` stays an optional string on Image, Video and Embed. The editor opens every such block with `caption: ""` (Puck draws a field typed in place only where the key holds a string) and a save drops an empty caption, so a stored study only changes where a caption was typed. Slides keep `caption: ""` as before.

## Gap test

1. Does the placeholder line under every image move the canvas away from the public page? Yes, by one line under each captionless block, as the slide show already does. He asked for the field to appear; `editor-matches-page.e2e.ts` already hides empty placeholder lines when it compares.
2. What names a linked image or a video player when the caption is a field? The caption's words when it is a string (the public page); on the canvas there is no link and the player's title falls back to "Video".
3. Before and after labels? Not captions: one per side, left where they are.
4. The enlarged view's caption? It sits in that view's top bar beside Close, not under the image. Left as it is, and said to him.
5. A caption with only spaces? Not on the page; saved as no caption.

## Assumptions

- A1: "standardize" means the Settings field and the Caption tool go, not that they stay as a second way in.
- A2: Embed is one of "any things that needs a caption".
- A3: the enlarged view's caption and the before and after labels are not part of this.
- A4: the same placeholder words replace the slide show's "Caption".
- A5: a caption typed in the old Settings box on an image that still has no file is kept, and its field shows once the file is there.
