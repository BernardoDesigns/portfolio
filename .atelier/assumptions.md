# Assumptions

## A1
- Choice: New component SignInDialog, plus the helpers onEscape, arrowFocus and useReturnFocus in keys.ts. arrowFocus and onEscape are unused until A2; they ship here because the SPEC names the shared key helpers in this PR.
- Why: The SPEC asks for them; no manifest exists (G1 exception in the SPEC) and nothing in the system covers them.
- Kind: invented-component
- Where: components/editor/SignInDialog.tsx, components/editor/keys.ts
- Verdict:

## A2
- Choice: One new glyph, ErrorGlyph (a circle with an exclamation mark), on the 24px grid at 1.5px stroke.
- Why: Criterion 27 needs an error icon and icons.tsx had none.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict:

## A3
- Choice: New classes under one "Editor kit: sign-in" marker at the end of the stylesheet: editor-dialog, editor-btn, editor-fill, editor-error. Only --fg, --ground and the rule and type tokens.
- Why: G1 exception, no manifest. The button is not the system Button because this one is a filled submit in a dialog with its own disabled look.
- Kind: invented-component
- Where: app/globals.css
- Verdict:

## A4
- Choice: Sign-in title is mono 16px bold, not Anton as in the sketch. The dim behind the dialog is --fg at 40 percent through color-mix.
- Why: The direction wins over the sketch (no Anton in chrome); the owner already said yes to the mono bold title. A veil needs some alpha of the two tokens.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: SignInDialog is open while mounted (no open prop). Esc calls preventDefault on the native cancel and fires onClose, so the parent decides.
- Why: Fewer states; matches "the kit discards nothing".
- Kind: unspecified
- Where: components/editor/SignInDialog.tsx
- Verdict:

## A6
- Choice: Chrome type in the dialog is 14px, between the direction's 12 and 16; the title and the password text are 16px.
- Why: Criterion 3 asks for 12 to 16px and does not name one size.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A7
- Choice: While waiting the submit button is natively disabled (the `disabled` attribute), the field read-only.
- Why: Criterion 26 says "disabled". Focus drops from the button on submit by click; the dialog stays modal and the error returns focus to the field.
- Kind: unspecified
- Where: components/editor/SignInDialog.tsx
- Verdict:

## A8
- Choice: Stories: Disabled and Waiting render the same picture, because the dialog's button is only disabled while waiting. Both stay so each state under States to cover has a target. Added a LongError stress story, a WrongPasswordFlow story (the SignInWrongPassword story with a play function), and Dismiss (Esc and backdrop). The wrong-password render target types and submits through setup steps.
- Why: The walk starts on SignInWrongPassword and must find it untouched, so the flow's play function lives on a sibling story.
- Kind: unspecified
- Where: stories/SignInDialog.stories.tsx, .atelier/render-plan.json
- Verdict:

## A9
- Choice: Two existing site tests were adjusted so the editor kit's CSS does not trip them: blocks.test.ts now ends its "Case study blocks" section at the editor marker, and tokens.test.ts leaves `.editor-*` rules out of its count of boxes that paint --ground.
- Why: The blocks test read from its marker to the end of the file; the grain test allows only one --ground fill. The dialog is an opaque layer over a dimmed page on purpose.
- Kind: unspecified
- Where: tests/site/blocks.test.ts, tests/site/tokens.test.ts
- Verdict:
