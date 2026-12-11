# Assumptions

## A1
- Choice: New component SignInDialog, plus the helpers onEscape and useReturnFocus in keys.ts (criterion 7). arrowFocus moved out: it ships with A2, where criterion 23 lives. onEscape is unused until A2.
- Why: The SPEC asks for them; no manifest exists (G1 exception in the SPEC) and nothing in the system covers them.
- Kind: invented-component
- Where: components/editor/SignInDialog.tsx, components/editor/keys.ts
- Verdict: right

## A2
- Choice: One new glyph, ErrorGlyph (a circle with an exclamation mark), on the 24px grid at 1.5px stroke.
- Why: Criterion 27 needs an error icon and icons.tsx had none.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict: right

## A3
- Choice: New classes under one "Editor kit: sign-in" marker at the end of the stylesheet: editor-dialog, editor-btn, editor-fill, editor-error, editor-keys (the shortcut in the dialog header) and editor-status (the screen-reader-only "Checking…" line). Only --fg, --ground and the rule and type tokens.
- Why: G1 exception, no manifest. The button is not the system Button because this one is a filled submit in a dialog with its own disabled look.
- Kind: invented-component
- Where: app/globals.css
- Verdict: right

## A4
- Choice: Sign-in title is mono 16px bold, not Anton as in the sketch. The dim behind the dialog is --fg at 40 percent through color-mix.
- Why: The direction wins over the sketch (no Anton in chrome); the owner already said yes to the mono bold title. A veil needs some alpha of the two tokens.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A5
- Choice: SignInDialog is open while mounted (no open prop). Esc calls preventDefault on the native cancel and fires onClose, so the parent decides.
- Why: Fewer states; matches "the kit discards nothing".
- Kind: unspecified
- Where: components/editor/SignInDialog.tsx
- Verdict: right

## A6
- Choice: Chrome type in the dialog is 14px, between the direction's 12 and 16; only the title is 16px. The password text inherits the 14px.
- Why: Criterion 3 asks for 12 to 16px and does not name one size.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A7
- Choice: While waiting the submit button is `aria-disabled` (not the native attribute) at 40 percent opacity, ignores activation, and keeps focus. A separate polite status element holds "Checking…" while waiting and is empty otherwise, so only the wait is announced. The field is read-only.
- Why: Criterion 26 says "disabled". Native disabled dropped focus to the document and announced nothing (Critic pass 1). The 40 percent look is the owner's call, now listed in the direction (criterion 48).
- Kind: unspecified
- Where: components/editor/SignInDialog.tsx
- Verdict: right

## A8
- Choice: Stories: Disabled and Waiting render the same picture, because the dialog's button is only disabled while waiting. Both stay so each state under States to cover has a target. Added a LongError stress story, a WrongPasswordFlow story (the SignInWrongPassword story with a play function), and Dismiss (Esc and backdrop). The wrong-password render target types and submits through setup steps.
- Why: The walk starts on SignInWrongPassword and must find it untouched, so the flow's play function lives on a sibling story.
- Kind: unspecified
- Where: stories/SignInDialog.stories.tsx, .atelier/render-plan.json
- Verdict: right

## A9
- Choice: Two existing site tests were adjusted so the editor kit's CSS does not trip them: blocks.test.ts now ends its "Case study blocks" section at the editor marker, and tokens.test.ts leaves `.editor-*` rules out of its count of boxes that paint --ground.
- Why: The blocks test read from its marker to the end of the file; the grain test allows only one --ground fill. The dialog is an opaque layer over a dimmed page on purpose.
- Kind: unspecified
- Where: tests/site/blocks.test.ts, tests/site/tokens.test.ts
- Verdict: right

## A10
- Choice: The "⌘ ⇧ E" shortcut is drawn as two new glyphs (CommandGlyph, ShiftGlyph) and an E in mono, with the text "⌘ ⇧ E" kept visually hidden for screen readers.
- Why: The Latin-subset JetBrains Mono has neither mark; each fell back to a different face and the shift arrow looked lighter and lower. Adding to the font files is outside this PR. The text stays so criterion 25's text is on the page.
- Kind: invented-component
- Where: components/icons.tsx, components/editor/SignInDialog.tsx, app/globals.css
- Verdict: right

## A11
- Choice: The dialog is anchored from the top (margin-top max(16px, 20vh)) instead of centred. The error line is 20px line height with the icon at the start of its first line. The walked story waits 400ms, not 800.
- Why: The title and field must not move when the error shows; the walker's step shot missed a longer wait.
- Kind: unspecified
- Where: app/globals.css, stories/SignInDialog.stories.tsx
- Verdict: right
