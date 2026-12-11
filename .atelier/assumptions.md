# Assumptions

## A1
- Choice: `onDiscard` is optional (`onDiscard?: () => void`), not required. With it missing, Discard draft… reads disabled (see A2).
- Why: lib/puck/layer.tsx (cms lane, not editable) mounts PageMenu without it, and typecheck must pass with that file as it is.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:

## A2
- Choice: `canDiscard` defaults to whether `onDiscard` is passed (changed in pass 2 on the Critic's finding; it was true). An explicit `canDiscard={false}` still disables it with `onDiscard` passed.
- Why: until the cms window passes `onDiscard`, /edit shows Discard draft… disabled, not enabled with a dead second button.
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
- Choice: (pass 2, replaces the pass 1 document listeners, which are gone) `onEscape` in keys.ts calls `noteEscape()`, which sets a module-level mark and clears it in a microtask. `useReturnFocus`'s cleanup reads the mark and clears it, and returns focus to the opener if the mark is set or focus is nowhere (body). No document listener. The mark cannot go stale: React finishes an Esc's state updates and runs the layer's cleanup within the key event's own turn, before the microtask. An Esc that closes nothing (Done, Exit, a question going back to its menu) has its mark cleared by that microtask before any later close. Esc typed in a page text field outside the kit never sets it.
- Why: criterion 60 now excepts an Esc close (criteria 7 and 53), and the kit specs rule out a global key listener. Tests: "return of focus" in tests/site/editor-kit.test.ts, plus the existing picker, popover and block frame Esc tests.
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

## A10
- Choice: BlockFrame's own Esc handler calls `noteEscape()` (one import and one line) before `onDeselect`.
- Why: that handler closes an open settings popover through the parent without going through `onEscape`, and the existing test needs focus to land on Settings. Without the mark it would not return.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A9
- Choice: Discard draft… and Delete case study… can only be disabled through `canDiscard` and not through `disabledItems`, which takes `PageMenuItem` values only.
- Why: the SPEC types `disabledItems` as `PageMenuItem[]` and keeps those two out of that type.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx
- Verdict:
