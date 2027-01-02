# Findings: claude/proofread-at-publish

## Findings

- A step that sends the owner's words to an outside model needs its seam decided before any code: here the local store's reader is a file beside the drafts, chosen by the store and never by the key, so a key in a shell can't make a test or a dev machine send a study out. Worth a line for the Builder: pick the reader by where the code runs, not by whether a credential is present.
- "Never change a word I haven't seen" reaches further than the fix itself. It ruled out the whole-page round trip (`toEditorData(fromEditorData())` rewrites fields no fix names), set the rule that a list too tall for the window can't be fixed until its end was in view, and made the server drop any row a press could not place. The gap test found the first; the promise line in the SPEC found the other two. Write the promise before the acceptance lines.
- The container's own npm rewrote `package-lock.json` whole (every `libc` field gone, 289 lines) for one added package. `npx -y npm@latest install <pkg> --save-exact` left only the new lines. Check the lockfile's diff before going on.
- Two kit tests count things a new surface trips over: no `font-style` anywhere in the kit's CSS, and `--editor-lift` read in one rule only. They show only when the whole unit suite runs, so run it before the browser tests, not after.
- Playwright's click waits for a button that is on, and a button with `aria-disabled` never is. A test that presses a button to prove it does nothing has to force the click.
- Seven Critic reads, where Atelier's loop plans three. Reads three to six each found another input where a fix beside bold or a link put a character on the wrong side of it, and each was patched as its own case. The reads stopped finding things only when the rule was restated in the owner's terms (a row shows words, so every word a fix touches must look the same all through) and the Critic was given what is accepted by design and asked to run made-up fixes by the hundred thousand against it. For a pure function with a rule like this, write the rule and a property test first, and give the Critic the accepted list from the first read.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Jan 2, 2027 | A study's Publish sent the saved draft as soon as it was pressed. | Where a reader is set up, the words are read first (20 seconds at most), and slips are listed for his ticks before anything is sent. With no reader, or no answer, it publishes as before and says the words weren't checked. | Bernardo asked for the typo pass "baked in" to the publishing flow and picked "One list, one press". |
