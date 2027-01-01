# Findings: claude/text-bar-clear-of-text

## Findings

- A thing pinned to the window (`position: fixed`) is not where its numbers say on iOS 26 once the keyboard has moved the view, and nothing the page can read says so (WebKit bug 297779 and Apple forum thread 800125: pinned and sticky things sit off by a bar's height or more, and stay off). The page's own boxes stay right among themselves. So chrome that has to sit beside text being typed on a phone lies on the page (`position: absolute`, counted from the page's corner) while the keyboard is up. Worth a line in the phone walk: anything pinned that must line up with content under a keyboard is suspect on iOS 26.
- No browser in the floor shows this: Chromium has no phone keyboard and none of iOS's view moves. His two screenshots were the only evidence: the bar lay across a short block with room under it, a place none of the code's three answers (under, over, docked at the top of the view) gives. The cause is the likeliest one, not a proven one. The test proves the cure, not the fault. The phone is the check that counts.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Dec 31, 2026 | The element's menu is always pinned to the window (`.editor-pointer { position: fixed }`, PR 340 placed it by the visual viewport). | While a field is typed in by touch it lies on the page; pinned again when the field is left. | Bernardo: "The new dir bar should never get in the way of the text I'm trying to change". |
