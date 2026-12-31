# Atelier findings: claude/caption-links

## Findings

- **An ask to add something is checked against the product before it is built.** Bernardo, Dec 30, 2026: "on the embed content block I want to add a caption field". The Embed had one since Dec 29: it shows under the block once the block has its link, and he had not met it. The note from that build said the Embed's caption was never tried in a browser. What Atelier should do when an ask says "add X": open the product and look for X first, with the block in each of its states. If it is there, say where and when it shows, in the first reply, and ask which case of his shows none. A thing the owner asks for twice is a thing he could not find, which is its own finding about where it sits.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | A caption was a plain string typed in a plain field, and typing in it kept the block's own tools up (PR 333). A caption now takes bold, italic, underline and a link, and the text menu is up while the caret is in it | the owner's ask | one PR |
