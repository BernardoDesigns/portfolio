# Assumptions

## A1
- Choice: B1 is a hand split of commit bbf9922 (claude/pointer-menu): FloatingBar.tsx taken whole, plus only the globals.css rules the pieces need, the editor-kit test updates and direction.md's two lines. No PointerMenu, StatusChip, .editor-pointer or .editor-chip exists in B1 (grep over components, app/globals.css, stories, tests/site, direction.md found none).
- Why: the full build ran about 606 source lines against the stop line; Bernardo approved the split on Dec 12 (option 1).
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, app/globals.css
- Verdict:

## A2
- Choice: The new class is named `.editor-input` and shares the existing field rule (`.editor-picker input`, `.editor-popover input`), so it gets the 2px corner, 44px height and 1px Poured grey outline from one rule.
- Why: the SPEC names the class; sharing the rule keeps one field look instead of a copy.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A3
- Choice: The focus ring on the bar is `outline-offset: -4px` via `.editor-bar .editor-btn:focus-visible`; the first control's selected chip is `inset-inline: 9px` (the standard chip is 2px at the sides).
- Why: 4px matches the held ring; 9px clears the pill's 22px left curve by the chip's corners.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A4
- Choice: The Publish seam fix has the pieces paint the Ink (`.editor-scroll`, `.editor-more`, `.editor-pinned`, `.editor-pinned > .editor-group`) and `.editor-bar` gets `background: none`; an enabled Publish clears its pinned wrapper with `:has(> .editor-fill:not([aria-disabled="true"]))`.
- Why: no Ink then lies under an enabled Publish, so its Poured grey fill meets the pill outline with no dark seam.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: Pill, ElementTools, PageTools and PublishTool are new components inside FloatingBar.tsx, not new files; `Tool`, `Group`, `ANNOUNCE` and `STATUS` are also exported. Exports only B2 will use are kept.
- Why: keeps the diff to one file and the bar's public API unchanged; B2 imports the pieces.
- Kind: invented-component
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A6
- Choice: Render plan states: default, text mode (EditorLook text-mode, first chip H2), selected (EditorLook page-mode), focus, disabled, phone width (phone-fit), plus the link layer. "dark" uses EditorLook block-mode: every target is shot in both themes, and the shadow-dark story forces dark so the harness reports a theme mismatch on its light shots.
- Why: every state in the SPEC maps to an existing story; no new story added.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A7
- Choice: SignInDialog plays (6 stories x 3 widths = 18) fail through the play runner, as on main; every other editor story passes at 375, 768 and 1280.
- Why: noticed and not done: a runner limitation with the dialog's focus and role queries, outside this SPEC. Record in .atelier/plays.txt.
- Kind: unspecified
- Where: stories/SignInDialog.stories.tsx
- Verdict:

## A8
- Choice: Size is counted against ec979e8 (the merge B1 stacks on), since local main lags it: 315 source lines, 474 total.
- Why: a count against stale main would include the editor look's already merged work.
- Kind: unspecified
- Where: git diff
- Verdict:
