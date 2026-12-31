# Captions take the text menu: marks and links

Bernardo, Dec 30, 2026: "on the embed content block I want to add a caption field.. and on all caption fields I want the full text edit menu that lets me add a link that will open a link in a different tab".

## What changes

- **The Embed's caption.** It is already there (captions-in-place.md): once the block has its link, the field is under it. Checked on a new block and after a reload. Nothing built for it here.
- **Every caption takes the text menu.** Image, Video, Embed and each slide of a Slide show: with the caret in a caption the menu is the text menu, with Bold, Italic, Underline, Link and Clear, then the block's move, Duplicate and Delete. No H2, H3, List or Quote: a caption is lines of text.
- **A caption's link opens in another tab.** Every one, one of this site's own pages too. It is Marking pink and underlined, as a link in a study's text is, and one that leaves the site ends in the arrow.
- **The empty field** still reads "Add caption here (optional)", centered, on the canvas only.
- **Enter** in a caption starts a second line; the page draws one line under another.

## What is stored

A caption with no mark and one line stays a string, as every caption was, so a stored study only changes where a mark or a link was made. One with a mark, a link or a second line is rich text (Tiptap JSON, the same as a text block's) of paragraphs only; the schema refuses a heading, a list or a quote in it, and a link's address goes through the same rule as every other link. `schemaVersion` stays 4: every stored study is still valid, and nothing is migrated.

A caption with a mark saved from a preview of this branch is refused by production until this is merged: no saving from the preview.

## Gap test

1. Does the field's own paragraph move the canvas away from the page? No: it is set in the caption's own face, size and line height, with no margin (captions.e2e.ts compares them; editor-matches-page.e2e.ts measures the caption around it).
2. What names a linked image or a video player when the caption is rich text? Its words, marks dropped.
3. The enlarged view's caption? Its words, as before: no marks or links there.
4. Markdown pasted in a caption? Its bold, italic and links land as marks; a heading or a list lands as lines of text.
5. A caption emptied? Not on the page; no key on an image, a video or an embed, an empty string on a slide so its field comes back.
6. A link to an unsafe address? Refused where it is typed (the link layer) and by the schema.
7. The history list's name for it? "Changed a caption", as before.
8. Typing in a caption used to keep the block's tools (Settings, Replace image) up; now the text menu is up while the caret is in the caption. A press on the block brings its tools back.

A fresh reader's dry run of this spec (Dec 30, 2026) added these, each built:

9. A link with a bold word in it is one link on the page: one stop for the Tab key, one arrow.
10. The enlarged view of a two line caption reads its lines with a space between them.
11. An email link in a caption opens the mail app, with no new tab left empty behind it. (A phone link is refused by the schema, as everywhere.)
12. A line break at the end of a caption is not drawn.
13. The field is named "Caption (optional)" for a screen reader: its hint is drawn by the stylesheet, which is not read.
14. A press on the picture gives the caret up for a mouse or a pen only. A finger that starts a scroll on the picture keeps its caret and its keyboard, so on a touch screen Done, or a tap in another field, leaves the caption.
15. Every caption link has `rel="noreferrer"`. A mark a caption does not know (code, strike) keeps its words and is not drawn. Runs of spaces in a caption are one space when it is next saved. With every mark cleared a caption is a string again.

The Critic's read added: bold and italic in a caption are drawn on the page as on the canvas (weight 600, and Archivo Italic, since the caption's mono face has no italic and none is faked); a non-breaking space typed in a caption stays one.

Left as it is, and said in the pull request: one of this site's own pages opened from a caption opens in another tab with no arrow to say so.

## Assumptions

- A1: "the full text edit menu" means that menu with the marks a caption can hold, not headings, lists or quotes under a picture.
- A2: "open a link in a different tab" means every link in a caption, this site's own pages included. A link in a text block keeps its rule (another site: new tab; this site: same tab).
- A3: "all caption fields" is Image, Video, Embed and each slide. Before and after labels are not captions.
- A4: plain captions stay strings, so no published study is rewritten.
- A5: the enlarged view shows a caption's words only.
- A6: the Embed needs nothing built: its caption is there, and he may not have seen it under the box.
