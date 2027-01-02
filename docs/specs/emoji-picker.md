# An emoji picker in the text bar

Status: building

Bernardo, Jan 2, 2027 (screenshot of the text bar): "I want to add emoji support to the text editor, let's get eames to sketch up some directions on how we can fit this in". Sketch round the same day, three options (`docs/sketches/emoji-in-text/`). His pick, by a tap on the card: "opt-1: A picker in the bar".

The plan below was put to him as seven lines for a yes. He had not answered when the build began: the coordinator asked for the build on my picks, since each is easy to change. So every line here is my call until he says otherwise.

## Before

An emoji can already be typed into any text with the device's own picker (Control Command Space on a Mac, the emoji key on a phone's keyboard). It is stored as plain text. Nothing in the editor offers one.

## What it does

1. **The tool.** In the text bar, after Link, in the same group: a face, named "Emoji" for a screen reader. It is there whenever Link is there: body text, headings, lists, quotes and captions. Pressed, it shows as on while its layer is open.
2. **Mouse only.** On a touch device (`(hover: none), (pointer: coarse)`) the tool is not drawn at all, and the bar is as it is today. A phone's keyboard has its own emoji key, and the bar is already full there.
3. **The layer.** A press opens a layer in the Link layer's place, hung from the bar on the side away from the text, 320px wide. From the top: a "Search emoji" field, which takes focus; "Lately", one row of up to 8, left out while it is empty; then every emoji in 9 named groups, in Unicode's order, in a list that scrolls inside the layer. 8 to a row, each cell 36px.
4. **Which emoji.** Unicode's set up to version 15.1, without the skin tone and hair parts, and with no skin tone choices: a hand is the yellow one. Newer ones are left out because a device that lacks one draws an empty box. The list and its names ship with the editor only, loaded the first time the layer opens. While it loads the list's place says "Loading". If it can't load it says "The emoji list didn't load. Close this and try again."
5. **A press on an emoji** puts it at the caret, or in place of the selected words, in the text the bar belongs to. The layer stays open and focus stays where it was (the search field for a mouse press, the cell for Return), so the next press places the next one right after it. The emoji is first under Lately the next time the layer opens: the row does not change while the layer is open, so nothing moves under the pointer.
6. **Search** narrows the list as letters are typed: every typed word must begin a word of the emoji's name or of one of its tags ("rock" finds the rocket and the rock, "check" the check marks). Results are one grid with no group names, names matching before tags. Nothing found says "No emoji by that name." Clearing the field brings the groups back.
7. **Keys.** In the search field, Down moves to the first emoji. On an emoji the four arrows move by cell and row, across the groups, Return or Space places it, and Up from the top row goes back to the field. The cell the arrows are on wears a 1px line. Tab leaves the grid in one step. Escape anywhere in the layer closes it and puts the caret back in the text. Each emoji's name is its label for a screen reader and its tooltip.
8. **Closing.** The face again, Escape, any other tool of the bar (Link's layer takes the place), a press on the page that lets the text go, the caret landing in another text, or a look at an earlier moment. Closing by the face or Escape puts the caret back in the text, after the last emoji placed. A press inside the same text leaves the layer open, as it does the Link layer: the caret moves and the next emoji goes there.
9. **Lately** is kept in this browser (`localStorage`, key `editor-emoji-lately`), the newest first, 8 at most, no doubles. It is not part of the site or of a draft. A browser that refuses storage just has no Lately row.
10. **Saved and published** as the plain character it is. Nothing in the stored shape of a study changes, and the public pages are not changed.

## Gaps answered (gap test, Jan 2, 2027)

1. "emoji" is a bar action of its own, not a mark: a mark's press would have run Clear's branch. The tool rides with Link in `ElementTools` and is told it is open by `emojiOpen`.
2. Escape. The layer stops its own Escape and closes. Escape on the bar with the layer open sends "emoji", which closes it: `PointerMenu` named every hung layer "link" before, and would have opened the Link layer.
3. Outside. A press in the top window outside the bar folds the menu and the layer with it, as today. In the canvas, a press anywhere but in the layer's own text lets that text go and closes the layer (ground, another text, a picture, a block's frame); a press in the same text leaves the layer open.
4. The layer holds its text's editor (`emoji` in `lib/puck/chrome.tsx`), beside `link`, with the same close rule, and `leaveText` clears both.
5. An emoji goes in without focusing the editor (`placeEmoji`): ProseMirror keeps its own selection while focus is in the layer and moves it past what went in. Proven in the browser test: two in a row land in press order, the draft saves, and a reload shows them.
6. Undo is Puck's: the page tools' Undo takes the last emoji out (acceptance 10). Each emoji is a step of its own when placed a second or more apart; quicker ones go together, as quick typing does. Command Z in the search field undoes the field's own typing: the key is stopped on the field, since Puck listens for it on the whole document and would take the last edit off the page.
7. Any other tool of the bar closes the layer first.
8. The bar holds every press, so a press on a cell never moves focus. The search field alone takes its press.
9. The layer is a column: the field keeps its place and the list scrolls, inside the room `PointerMenu` gives a layer (`--room-y`). In very little room the list is short, never the field hidden.
10. Width: 8 cells of 36px, the layer's padding, and 16px kept for the list's scrollbar.
11. Lately is read when the layer opens and not redrawn while it is open.
12. The tool says `aria-haspopup="dialog"` and the layer is a dialog named "Emoji". `Tool` gains `popup` for that.
13. Opening the layer closes the Link layer and the block's Settings.
14. Tab leaves the layer for the next stop and the layer stays, as the Link layer does.
15. Touch is the stylesheet's: `.editor-emoji-tool` is not displayed under `(hover: none), (pointer: coarse)`, so the strip does not count it.
16. The list is `lib/emoji/set.json`, written by `tools/make-emoji.mjs` from the dev dependency `emojibase-data` (Unicode's names and tags). The editor loads it with one dynamic import.
17. A look at an earlier moment closes the layer.

## Known and left

- A cell is 36px, under the kit's 44px target. It is reached with a mouse or the arrow keys only.
- Flags are drawn as two letters on Windows, which has no flag emoji.
- The search knows English names only.

## Not in this build

- Typing a colon for a list (opt-2) and a short set of his own (opt-3).
- Skin tones.
- Anything on a phone.
- A fixed emoji drawing for visitors: each device draws its own.

## Acceptance

1. With a mouse, a caret in a paragraph shows a face tool right after Link. With a caret in a caption it is there too.
2. At 390 wide on a touch device the bar has no face tool.
3. A press on the face opens the layer with the search field focused, and the face reads as pressed and expanded.
4. Typing "rocket" leaves the rocket first. Down shows which cell the arrows are on. Return on it puts a rocket at the caret, and the layer is still open.
5. Two presses place two emoji side by side, in press order.
6. With words selected, a press replaces them.
7. After a press the emoji is first under Lately when the layer is opened again, and it still is after the page is loaded again.
8. Escape closes the layer, focus is back in the text, and typing goes on after the emoji.
9. A press on the page outside closes the layer.
10. Undo takes the emoji out again.
11. The emoji is in the saved draft as a plain character, and the study's public page draws it.
12. Every group has a name, no emoji appears twice in the groups, and none of the skin tone parts is listed.
