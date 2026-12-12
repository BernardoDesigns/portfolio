# Assumptions

Editor polish 1 (docs/specs/editor-polish-1.md).

## A1
- Choice: the handle wins by stacking, `.editor-handle { z-index: 1 }`, not by shrinking the points' hit areas. The points keep their 44px areas; only where they overlap the handle tab does the handle take the press.
- Why: criterion 1 keeps the points reachable outside the handle and by keyboard, and a smaller hit area would break the 44px rule.
- Kind: unspecified
- Where: app/globals.css

## A2
- Choice: the held ring is an outline 4px inside the control (`outline-offset: -4px`) in `currentColor`. A held bar control trades to a Poured grey fill with Ink type and an Ink ring; a held Publish trades the other way, to an Ink fill with a Poured grey ring (corrected after the Critic: the first log had Publish backwards).
- Why: the type color is the only color that reads on both fills, and outline draws no layout.
- Kind: unspecified
- Where: app/globals.css, docs/direction.md

## A3
- Choice: the page menu goes under Page at every width, not only at 375. FloatingBar measures Page and the menu and sets `--menu-left` on the wrap; the stylesheet places the menu.
- Why: "script measures, never moves". One rule at every width reads more like one system than a 375-only exception.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, app/globals.css

## A4
- Choice: Enter fires a menu item on keydown (repeats ignored); Space fires on keyup. Both prevent the native click, so each key fires once.
- Why: native buttons fire Enter on keydown and Space on keyup; matching that keeps the feel and stops the double fire.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx

## A5
- Choice: Tab out of the page menu or the picker is handled by `onTabOut` in keys.ts: it prevents the native Tab, marks the direction, closes, and `useReturnFocus` moves focus to the tab stop beside the opener in that direction, inside the opener's own document.
- Why: once the layer unmounts, the native Tab has nowhere to go from, so focus fell to the body. Reading the opener's own `ownerDocument` keeps it right inside the canvas iframe.
- Kind: unspecified
- Where: components/editor/keys.ts, PageMenu.tsx, BlockPicker.tsx

## A6
- Choice: `useReturnFocus` takes optional `opener` and `fallback` lookups. The popover's fallback is Page; the picker's opener is its own "+".
- Why: criterion 11 and 12. A menu item that opened the popover is gone by the time it closes.
- Kind: unspecified
- Where: components/editor/keys.ts, SettingsPopover.tsx, BlockPicker.tsx

## A7
- Choice: the picker closes on a `pointerdown` outside its add line, listened for on the picker's own document, and leaves focus where the press put it.
- Why: criterion 11. The add line, "+" included, counts as inside so pressing "+" again toggles rather than closes and reopens.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx

## A8
- Choice: the divider's 44px press band is a `min-height` and negative margin on its pick, centred on the rule. No markup change.
- Why: criterion 8 says CSS only.
- Kind: unspecified
- Where: app/globals.css

## A9
- Choice: the checkbox tick is a rotated L drawn with two `--fg` borders on `::after`, no glyph or image.
- Why: only `--fg` and `--ground` may draw, and a border scales cleanly at 2px.
- Kind: unspecified
- Where: app/globals.css

## A10
- Choice: the drop shadow is one token, `--editor-shadow`, in `:root`, two layers of `--color-ink` (18 and 28 percent) and set once on `.editor-surface`. It is not traded between themes.
- Why: criterion 16. A shadow from `--fg` would be Poured grey in dark and glow. Every element with `.editor-surface` is the bar or a layer hanging from it, cms's own layer and alert included, so one rule covers them all.
- Kind: unspecified
- Where: app/globals.css, docs/direction.md, tests/site/editor-kit.test.ts

## A11
- Choice: over the Ink header wall in light, the Ink shadow does not show; the 1px Poured grey outline separates the bar there, as before.
- Why: an Ink shadow on Ink cannot read. A lighter shadow would be a third color, which the direction rules out.
- Kind: unspecified
- Where: stories/FloatingBar.stories.tsx (ShadowLight)

## A12
- Choice: field styles live in the stylesheet as `.editor-field` and `.editor-popover fieldset`, `.editor-btn` in a popover, and `::file-selector-button`. The cms window opts in by class.
- Why: criterion 13. The upload fields are cms lane markup, so the site lane can only offer the classes.
- Kind: unspecified
- Where: app/globals.css, stories/SettingsPopover.stories.tsx

## A13
- Choice: the EscapeClosesLayer story reads the strip's box inside its wait, not once before it.
- Why: it flaked once at 375 on a cold first load, while the bar width was still pouring. Six reruns on this build and on the main build passed.
- Kind: unspecified
- Where: stories/FloatingBar.stories.tsx

## A14
- Choice: the SignInDialog plays that fail in my offline play runner (Default, Focus, Disabled, Waiting, ErrorState, Dismiss) are left as they are.
- Why: they fail the same way on the main build in that runner, so it is the runner (no showModal focus in the routed page), not this change. Bernardo's hand check in Storybook covers SignInDialog Default.
- Kind: unspecified
- Where: stories/SignInDialog.stories.tsx

## A15
- Choice: (Critic M1) the add line drops its own `z-index: 1`. The divider's band stacks at 2, a "+" not yet shown at 1 (under the band), a shown "+" at 3 (over it), the picker at 4. A first try made the unseen "+" take no press at all with a mouse; that broke every synthetic click on "+" in the plays (and would break voice control), so it went.
- Why: the add lines above and below a divider reach into its 44px band, and the old stacking context put them, and their unseen "+", over the band, so a click on the divider opened a picker or did nothing. Next to a divider the line now shows when the gap outside the band is hovered, and then its "+" wins. As a side effect the open picker now also sits over a later video's play button (z 1), which it used to fall under.
- Kind: unspecified
- Where: app/globals.css, stories/BlockFrame.stories.tsx (ShortBlockPress probes the band above, on and below the rule with real add lines)

## A16
- Choice: (Critic M2) the page menu's place is read again on a ResizeObserver of the menu and the bar and on the strip's scroll, as well as on swaps and window resize.
- Why: at 375 it was placed from a stale menu or bar width and ran off the screen. The PageMenuUnderPage play now checks it is still placed 600ms on.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx

## A17
- Choice: (Critic M3) Space is no longer prevented on keydown in the page menu, so the item draws its held ring; keyup still fires it once and is prevented.
- Why: criterion 2 says pointer or Space.
- Kind: unspecified
- Where: components/editor/PageMenu.tsx

## A18
- Choice: (Critic S1, S2) the picker also listens for an outside press on the page around the canvas iframe, where the bar is. `useReturnFocus` never takes the body as an opener, and the page menu names Page as its opener.
- Why: a press on the bar left the picker open, and in Safari a pointer press leaves focus on the body, so Tab out of the menu went to the page's first stop.
- Kind: unspecified
- Where: components/editor/BlockPicker.tsx, components/editor/keys.ts, components/editor/PageMenu.tsx

## A19
- Choice: (cms gate) a "+" always lies over a divider's band (z 3 against 2), shown or not. A left point keeps a 28px column over the handle (its ::before, z 2 against 1): from its dot's left edge, 12px out from the block edge, to its hit area's right edge. The handle still grabs left of that column; the tab still draws whole.
- Why: e2e/gate picker.e2e.ts could not click the "+" under Text above a Divider, and resize.e2e.ts could not drag "Resize left edge" from its centre on a one-line Text block. A press on the point's centre or dot now always resizes.
- Kind: unspecified
- Where: app/globals.css, stories/BlockFrame.stories.tsx (OneLineSelected, OneLineResize, ShortBlockPress), tests/site/editor-kit.test.ts
