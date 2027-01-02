# SPEC: proofread at Publish

Bernardo, Jan 2, 2027, 11:21 ET: "Then i want to brainstorm on how we can bake in this step to the publishing flow" (the step: a typo and grammar pass on a study). His pick on the sketch, 12:46 ET: "I like opt-2 also, but let's let the page menu take up as much of the screen vertical height so I don't have to scroll so much". What reads the words, his tap at 12:56 ET: "Claude, strongest model". The plan in short, and what must never break, 12:58 ET: "yes never change a word I haven't seen and approved first".

Sketch: `docs/sketches/proofread-at-publish/` (opt-2, one list, one press).

- User: Bernardo, the site's one editor, publishing a case study he has just rewritten, often several times a day, on his Mac or his iPhone
- Arrives from: a case study's editor (/edit/work/ and the study's slug), signed in, with unpublished changes and the bar's Publish button lit

The 17 lines under "What it does" were shown to him in full in the thread at 12:57 ET. He answered the short version of them a minute later, in the project chat, with the yes above. He was told the full list stands unless he edits it.

## Promise

- "never change a word I haven't seen and approved first"
  Check: `npx vitest run tests/site/proofread.test.ts` and `e2e/gate/proofread.e2e.ts` | against: fake (a reader that answers from a file; the real reader is not called by any test)
  Kept when: a row he unticked is not written; a row he could not see (the list scrolls and its end was never reached) can't be sent; "Publish as is", Cancel, Esc and a press on the page write nothing.

## Before

Publish on a case study saves what is on screen, then `publishDraft` (`lib/edit/actions.ts`) checks the stored draft, commits it and takes home along. Nothing reads the words. A typo pass was done by hand, by Claude in a thread (PR 364).

## What it does

1. Pressing Publish on a case study reads its title, summary, headings, text blocks and captions before anything is sent. The button's ring turns while it reads.
2. Nothing found: it publishes as it does today, with no list.
3. Slips found: one list opens above the bar. Each row shows the words before and after, with a tick. A word the reader only doubts (like "vibe-coded") comes unticked.
4. The list grows to the window's height less 16px, and only scrolls inside itself past that.
5. "Fix N and publish" writes only the ticked fixes into the study, then publishes. N follows the ticks.
6. The fixes are one Undo step in the editor.
7. "Publish as is" publishes his words unchanged. It is never the pink button.
8. "Cancel", Esc, or a press on the page closes the list. Nothing is published and nothing is changed.
9. A word left unticked when he presses "Fix N and publish" is kept, and is not raised again on any study. Another slip in the same sentence still is.
10. Kept words live with his drafts in private storage, not in the public repo.
11. If the reader doesn't answer within 20 seconds, fails, or has no key, it publishes as today and says so.
12. If a fix can't be written because the text changed under it, nothing is published and the list names the row.
13. A study over 12,000 words isn't read. It publishes as today and says so.
14. Home's "Publish all" is not checked in this build. It publishes as today.
15. Only he, signed in, can start a read. Visitors never can.
16. The reader never rewrites for style. It only flags spelling, typos, doubled or missing words, and plain grammar slips.
17. Edit mode on a phone: the same list, the same three buttons, all reachable without a sideways scroll.

In edit mode: this is edit mode only. The public page is not changed.

## Words on the screen

- List heading: "3 slips found" (or "1 slip found")
- Buttons: "Fix 2 and publish", "Publish as is", "Cancel"
- Not checked: "Published. The words weren't checked this time."
- Fix refused: "This line changed since it was read. Nothing was published."
- Too long: "Published. Too long to check in one go."
- Mine, added for his rule (told to him at 13:05 ET): under the rows while a long list has not been scrolled to its end, "Scroll to the end of the list first."
- Mine, added after the first Critic read (not shown to him before the build): under the rows once the list's end was seen and a row is unticked, "Unticked words stay as written and aren't raised again."
- A row: the place in bold ("Summary", "Title", "Text, block 6", "Heading, block 3", "Caption, block 4"), then the words before struck through, an arrow, the words after. A refused row carries the Fix refused sentence under it.

## The model

Button version: a dictionary spellcheck could underline unknown words. Model needed for: a real word in the wrong place ("compliments" for "complements"), a missing or doubled word, and telling a coinage from a typo.

Public and paid: no, only the signed-in editor can start a read (`requireEditor`), one call per Publish press.

- Model: `claude-opus-5-6`, through the official SDK (`@anthropic-ai/sdk`), structured output, effort low, one request of at most 18 seconds, no retry. Opus 5.6 needs 30-day data retention on the key's organization.
- The key is `ANTHROPIC_API_KEY` on Vercel, production only. Bernardo adds it himself. It is never printed or logged, and no word of a study is logged.
- The model only shows: it changes nothing by itself. Every change is a row he ticks and a button he presses.
- What it is sent: the text of the fields in line 1 and the kept words. No image, no address, no password, no other field.

## My calls

- **A long list and his rule.** While the list scrolls and its end has not been reached, "Fix N and publish" is off and the line "Scroll to the end of the list first." shows. A row he can't have seen is never written.
- **A locked study is not read.** Its words are behind a password, and a read would send them to Anthropic's API. It publishes as today and says "Published. The words weren't checked this time." One line turns this on if he wants it.
- **A doubted row has a suggestion too.** The reader only raises what it can fix. A doubt is a fix it is not sure of, shown like any row, unticked.
- **Kept by either button.** "Fix N and publish" and "Publish as is" both keep the rows that are unticked when pressed, if the list's end was reached: one rule, so the list can say it in one line ("Unticked words stay as written and aren't raised again."). A doubted row opens unticked, so leaving it alone keeps it: the line is there so that is never a surprise. (First Critic read: the earlier rule, "Publish as is keeps only with no row ticked", could not be said in a line, and nothing on screen said a word was being kept.)
- **What is kept** is the slip's own words ("vibe-coded"), compared without regard to capitals. At most 500, each one line and 80 characters at most. The reader's own name for the slip is used only when it is in the words the row strikes through and gone from the words that replace them (so a common word the fix keeps, like "list", is never what is kept); otherwise the struck words are. Struck words longer than 80 characters with no such name are not kept, and that slip is raised again.
- **A fix changes only what its row shows.** A slip that would add, drop or swap a no-break space, a doubled space, a character with no width, or a space at either end is dropped on the server: the row could not show it.
- **The buttons in the list are outline pills**, as the picked sketch draws them: the bar's Publish under the list stays the one pink button, and a press on it with the list open moves focus to the list.
- **The list is a group, not an alert**: its count takes focus as it opens and is read then. As an alert every tick would read the whole list again.
- **A home draft that can't be read** counts as a lock pressed: the study is not sent out, and the publish says the words weren't checked.
- **After a fix that did not land** only the rows that did not land come back, so one that is on the page is not written twice.
- **Publish problems first.** A study the editor already knows can't publish (a missing picture, no title) is not read: the publish walk says what to fix, as today. The read happens on the press that can go through.
- **An edit while it reads** ends that press with today's words: "The latest changes aren't saved yet, so nothing was published. Save, then publish again."
- **An edit while the list is open** closes the list: its rows were read from the text before the edit.
- **Previews and sample studies** are not read: they can't publish from the editor.
- **Retry after "The published version changed since you started"** (Overwrite) does not read again.
- **Where focus goes.** The list's heading takes focus as the list opens, so Enter does nothing by mistake. When the list goes by Cancel or Esc, focus lands on the bar's Publish button.
- **What the reader may change** is bounded on the server: a fix's before must be in its field exactly once, at most 200 characters, and its after at most 60 characters longer. Anything else is dropped. At most 60 rows.

## Gaps answered (gap test, Jan 2, 2027)

1. Autosave is stopped before the read, as it is before the publish, so an edit made while it reads stays unsaved and ends the press with today's unsaved line. The publish sends the draft the read read.
2. While the list is open nothing is publishing: the ring is still, Publish is lit, Exit and Page work. A press on the bar's Publish then starts no read: it moves focus to the list's heading.
3. The list sits below a save conflict and the discard questions, and above everything else in the slot. Opening Page, History or Settings closes it, with no publish.
4. Any press on the canvas closes the list while it is open (a press on text starts an edit anyway). A press on the bar or the list does not.
5. After Cancel, Esc, "Fix N and publish" and "Publish as is" focus lands on the bar's Publish button, or on the folded dot when the bar is folded.
6. Stop is not offered until the read has answered.
7. The fix's own change to the page is not "an edit while the list is open": it is saved like an edit and closes nothing. Chrome hands the editor a function that sets the page's data at once, as one recorded step.
8. Only the fixed fields are written. Every other field of the page keeps the very value it had, so nothing he didn't see changes (a caption is not trimmed, a space is not collapsed).
9. Fixes are placed on the text as it was read. Two that overlap, one whose before spans a line break or two paragraphs, or one no longer found exactly once, are refused. The rest of a field's fixes are written from its end to its start. Only the letters that differ are written, so words the fix keeps hold their marks (bold, a link). A row shows words, so every word a fix touches must look the same all through: a letter added to a bold word joins it, while a fix in a word that is half bold or half a link, or a whole word, a comma, a bracket or a dash added beside a seam between marks, is not shown as a row at all, since no row could say which side it belongs to. A fix that adds, drops or moves a space he can't see (a tab, a no-break space, a doubled space) is not shown either; the check is strict, so some honest slips right beside such a space go unraised. A rich text field is read as its paragraphs, one per line.
10. A slip carries its own words (what is kept and compared, "vibe-coded") apart from the span to write (before and after, with enough neighbours to be found once). Kept words are sent to the reader as words to leave alone, and a slip whose own words are kept is dropped on the server too.
11. Nothing is kept from a list whose end was not reached.
12. Words are kept after the fixes are on the page and before the publish is sent. A failure to keep them doesn't stop the publish. Past 500 the oldest go.
13. Acceptance 7 (a refused fix) can't be reached in a browser test without a door that skips the server's check, so it is tested on `applyFixes`, on the list's refused row, and drawn in Storybook.
14. The real reader runs only on the live site (Vercel's production with the remote store: not a preview, and not a machine that points at the remote store with a key in its shell). The local store always answers from the file, key or no key, so no test or dev machine sends words out.
15. The server checks that the draft can publish (the same check Publish runs, and a lock waiting on home) before it reads. One that can't is not read: the publish then says why, as today.
16. Locked means behind the password already, or its lock pressed on home and not yet published.
17. The two notes ("weren't checked", "Too long") show once that publish has gone through, as a status line with Done, while it builds and after. Home's changes not going, a stop, a failed build and a save error come first. Done or the next Publish press clears it.
18. The layer is a column: heading, list, buttons. Only the list scrolls. The stack stops 16px under the window's top while the list is open, and takes off what the chip is lifted by on a phone.
19. More row names (mine): "Eyebrow, block 3" and "Caption, block 4, slide 2". Blocks are numbered as the publish walk numbers them.
20. See "Not in this build": client, role, a Before / after block's labels and an Embed's title are not read.
21. One request, `maxRetries: 0`, `timeout: 18000`, `max_tokens: 8000`, effort low. A refusal, an answer that doesn't fit the shape, or one cut short counts as failed. No fallback model. Words are counted as the fields' text split on spaces. How long a real study takes to read was not measured here: the container has no key and can't reach the API.
22. The last read is remembered for the draft it read. Publish pressed again on the same saved draft (after Cancel, or Retry publish) shows that answer and pays for no second read.

## States

default, empty (nothing found, no list), least room (a phone in portrait with 12 rows), selected (a ticked row) and unticked, shortest content (a one letter fix), hover, focus, disabled (Fix with no ticks, or the end not reached), loading (ring turning), error (fix refused), pending, failed, low confidence (the doubted row), overridden (he unticks), out of scope (too long, or locked), answers with actions (the rows and buttons), one item, many items (12), longest string (a whole long sentence as one fix).

## Test seam

With no key and the local store (dev, tests, CI), the reader answers from a file beside the drafts, `_proofread.<slug>.json`: `{ "slips": [...] }`, or `{ "fail": true }`. No file: nothing found. Nothing writes that file outside the tests. On Vercel with no key there is no reader: every publish says the words weren't checked.

## Known and left

Seven Critic reads. In the last, about 740,000 made-up fixes were run: the words written were always the row's change and nothing else. What is left is about where bold and links end, never about words.

- Two ticked rows that touch, right at a seam between marks, can leave a bracket against a bold colon (`Launch:` bold, then `;we`: one row drops the `;`, the other writes `(we`). Each row is checked against the line as it was read, not as the other row leaves it.
- A straight `'` counts as part of a word, so one added as an opening quote before a bold word is written bold.
- A fix is refused, and so never shown, more often than it must be: a bold word split in two ("alot" to "a lot"), punctuation changed just outside a bold word, a word added before a line break when the next line starts bold, a slip beside a no-break space.
- No way on the screen to take a kept word back. Home's waiting changes go along from the list's buttons with no word about it. The list can open after he clicked into the page during a read. After a fix that did not land, the words left unticked are not kept.

## Not in this build

- Marks in the page's text, and a check while typing.
- Home's "Publish all", home's own words, and Photography.
- The study's settings (share title and description), client, role, tags, labels, metrics, the header's third label, alt text, a Before / after block's labels, an Embed's title.

## Acceptance

1. A study with a slip in its summary: Publish opens "1 slip found" with the row ticked; "Fix 1 and publish" writes it, publishes, and the stored published study holds the fixed words.
2. Undo once after that brings the old words back on the page.
3. Unticking the row and pressing "Publish as is" publishes the old words, and the word is kept: the next Publish opens no list.
4. Cancel, Esc and a press on the page's ground each close the list with no publish and no change.
5. A doubted row opens unticked.
6. A reader that fails publishes and says "Published. The words weren't checked this time."
7. A fix whose words are no longer in the text publishes nothing and the row says "This line changed since it was read. Nothing was published."
8. At 390 wide with 12 rows the three buttons are inside the window and nothing scrolls sideways. With 40 rows "Fix N and publish" is off until the list is scrolled to its end.
9. Nothing in `content/` or `public/media/` changes.
