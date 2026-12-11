# Assumptions

## A1
- Choice: `onDiscard` is optional (`onDiscard?: () => void`), not required. The discard question's second button does nothing when it is missing.
- Why: lib/puck/layer.tsx (cms lane, not editable) mounts PageMenu without it, and typecheck must pass with that file as it is.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A2
- Choice: `canDiscard` defaults to true, and is not tied to whether `onDiscard` is passed.
- Why: the SPEC gives no default. Until the cms window passes `onDiscard`, /edit shows an enabled Discard draft… whose second button fires nothing.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A3
- Choice: `startConfirming` widens to `boolean | "discard"` (true still means the delete question) so the discard question can have a story and a shot.
- Why: the existing prop is how the delete question gets its shots; a second prop would be more API.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A4
- Choice: `useReturnFocus` keeps returning focus on Esc wherever focus sits. It listens for Escape on the document (capture) and a later focusin cancels it. Otherwise it returns only when focus is on the body or nowhere.
- Why: criterion 60 read alone would break A2/B criteria 7 and 53 (Esc from a bar control closes the layer and focus returns to the opener) and their existing tests for the picker and the settings popover. Both hold this way.
- Kind: unspecified
- Where: components/editor/keys.ts
- Verdict:

## A5
- Choice: In criterion 60, "inside the layer" is read at cleanup as focus on the body, since the layer is already out of the DOM by then.
- Why: the hook has no ref to the layer.
- Kind: unspecified
- Where: components/editor/keys.ts
- Verdict:

## A6
- Choice: `docs/direction.md` Poured grey line: "a disabled bar control's type" now reads "a disabled bar or menu control's type". No new colour.
- Why: a disabled menu item is a new place that draws that colour at 40 percent. The Ink line's "disabled or waiting editor control" already covers it.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## A7
- Choice: Disabled items keep the existing `.editor-surface .editor-btn[aria-disabled]` rule, so no CSS was added. A focus ring shows on a disabled item that holds keyboard focus (seen in the item disabled and image mode disabled shots).
- Why: the SPEC says disabled matches the bar's undo and redo, and focus on a disabled item must stay visible.
- Kind: unspecified
- Where: app/globals.css (unchanged)
- Verdict:

## A8
- Choice: Render plan states: the SPEC's list for PageMenu plus the A2 states `image mode disabled` and `block mode disabled`, and one extra `publish blocked` for canPublish false, all in one plan with slug `page-menu`.
- Why: one session builds both specs and the critique traces by number.
- Kind: unspecified
- Where: .atelier/render-plan.json, stories/FloatingBar.stories.tsx
- Verdict:

## A9
- Choice: Discard draft… and Delete case study… can only be disabled through `canDiscard` and not through `disabledItems`, which takes `PageMenuItem` values only.
- Why: the SPEC types `disabledItems` as `PageMenuItem[]` and keeps those two out of that type.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:
