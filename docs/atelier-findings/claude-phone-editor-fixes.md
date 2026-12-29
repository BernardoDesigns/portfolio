# Atelier findings: claude/phone-editor-fixes

## Findings

- A read of "the next element" broke when another build put an element there. Back to top found the footer as its band's next sibling; the enlarged view (Dec 28) was mounted between them, closed and with no box, and an empty box reads as the window's top, so the dot showed on every unscrolled page. Nothing tested the dot on a public page at rest. When a component finds a neighbour by position in the tree, the test has to run on the real page, and a build that mounts something in a shared layout should look at who reads its siblings.
- "Nothing happens" was a refusal nobody saw. Set link refused an address with no `https://` in a line of words that, on a phone with the keyboard up, sat out of sight. The fix that matters is taking the address; a refusal a person cannot see is the same as a dead button.
- Editor chrome was placed by the window's height, which on iOS does not change when the keyboard comes up. Anything placed against "the bottom" in the editor should read the visual viewport. No headless browser has a phone keyboard or iOS's bar, so these are tested by making the window short and are owed a real phone.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | The enlarged view zoomed every image to 4×, a small file too (Dec 28: "2× and 4× still zoom"). It stops at the file's own pixels now, and a file drawn pixel for pixel has no zoom | production, by the owner on his phone | part of one PR |
| 2026-12-29 | An upload's long edge was capped at 2560 pixels (Dec 10). A still keeps up to 3840 for the enlarged view; pages still draw nothing wider than 2560 | production, by the owner | part of one PR |
| 2026-12-29 | A study too short to scroll showed Back to top at once ("still ends with the dot"). It shows on no page that has not been scrolled | production, by the owner | part of one PR |
