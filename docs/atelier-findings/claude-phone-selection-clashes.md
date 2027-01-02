# Findings: claude/phone-selection-clashes

## Findings

- A phone draws bars of its own that a page can neither see nor move: iOS's Cut, Copy, Paste bar beside selected words, and its arrows-and-tick bar over the window's foot. A control of ours placed "beside the text" or "at the window's foot" has to assume they are there. Ask what the device itself draws in that spot before choosing it.
- "Comes back down after" assumed the phone's bar leaves with the keyboard. On iOS 26 it can stay. A lift for something the page cannot see should not end on a signal the page made up.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Jan 2, 2027 | Dec 29, 2026: the chip parks 72px higher only while a field is typed in by touch, and comes back down when the field is left. | Once a field has been typed in by touch the chip stays 72px higher until the page is left or loaded again. | Bernardo, Jan 2, 2027: with the keyboard gone his iPhone's bar still covered the publish dot, and its tick did nothing. |
| Jan 2, 2027 | Dec 29, 2026: text typed in by touch has its tools beside it (under or over) whenever there is room in view. | With words selected, the tools dock at the top of the part in view (or its foot when the words are at the top). With only a caret, as before. | Bernardo, Jan 2, 2027: iOS's own Cut, Copy, Paste bar hangs beside the selected words and lay over the tools. |
