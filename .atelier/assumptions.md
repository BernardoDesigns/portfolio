# Assumptions

Movable bar, PR 1 (docs/specs/movable-bar.md, criteria 1 to 15).

## A1
- Choice: a drag settles at the column whose own centre (where the bar's centre sits at that spot: at the margin, centred, at the far margin) is closest to the bar's centre, not at the window's left, middle or right third.
- Why: criterion 3 says "the nearest of 6 spots by the bar's centre", then glosses it as thirds. Read as thirds, a bar wider than a third of the window (the page bar at 768 is about 560 of 768) can never reach the left or right spot by drag, because its centre can't get into the outer thirds while it is kept whole. Closest spot centre keeps "nearest spot" true at every width; at 1280 the two readings differ only by a few dozen pixels at the boundaries. Rows still split at the half, which is the same under both readings.
- Kind: spec reading
- Where: components/editor/spot.ts (nearest)

## A2
- Choice: criterion 14's second clause ("nor at a top spot it is moved to away from the title") is not asserted. With the whole-page story at 1280x800 and the page at its top, every top spot reaches the title's first line: its lines run x 171 to 757, and the page bar at top right starts at x 685, so about 70px of the bar's left end sits over the title. The start (bottom centre) and the other bottom spots are clear, and the TitleClear story asserts that.
- Why: no top spot clears the title at scroll top with the page bar's width, so the clause can't hold as written without changing the spots or the bar. Not mine to change: carried to the coordinator and Bernardo as an open question. PR 2's 44px dot at top right (x 1188 to 1232) would clear it.
- Kind: spec gap, needs Bernardo
- Where: stories/EditPage.stories.tsx (TitleClear)

## A3
- Choice: the kept spot is read with useSyncExternalStore (server snapshot: the start), and a move goes through keepSpot, which saves and tells the bar. Where storage throws, the spot lives in memory for the page.
- Why: setting state in a layout effect trips the repo's react-hooks lint rule; ThemeSwitch and Video read browser state the same way. Memory keeps criterion 6's "still moves" when storage is unavailable.
- Kind: unspecified
- Where: components/editor/spot.ts, components/editor/FloatingBar.tsx

## A4
- Choice: the grip uses the block handle's dot glyph (HandleGlyph) at 20px, and its 1px rule is its own right border in Poured grey. New in the kit (G1 exception): the class `.editor-grip`; on `.editor-bar-wrap` the attributes `data-row`, `data-column` and `data-dragging`, and the custom properties `--drag-x` and `--drag-y` (the drawing offset, 0px by default); the grip's description "Drag, or use the arrow keys" (an sr-only line it names with aria-describedby) (after the Critic, finding 4). No new token and no new color.
- Why: criterion 2 asks for "a dot glyph"; the kit already has one for "move this", so the bar's grip reads as the same verb as the block's handle.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx, app/globals.css

## A9
- Choice: on a server-rendered /edit page with a kept spot other than the start, the bar's first paint is at bottom centre and it then jumps (no glide) to its spot as it hydrates. Left as is.
- Why: the server can't read local storage, and matching the server's markup on the first render is what keeps hydration clean. Hiding the bar until hydrated would trade a jump for a blink. Critic finding 5, minor.
- Kind: unspecified
- Where: components/editor/spot.ts (serverSpot), components/editor/FloatingBar.tsx

## A10
- Choice: Esc during a drag is also caught in every same-origin frame's document (the canvas), not only the host's (Critic finding 2). Checked in a real browser by the DragEscapeInCanvas story; happy-dom can't load frames.
- Why: the editor holds presses so the canvas keeps its selection, so focus can stay in the canvas through a drag.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx (onGripDown)

## A11
- Choice: the left-spot layer rule applies from 768 only (Critic finding 6).
- Why: under 768 the bar spans the window and criterion 11 says the columns look the same, layers included.
- Kind: unspecified
- Where: app/globals.css

## A5
- Choice: at phone width the bar's controls go from 6px to 5px side padding.
- Why: the grip's 44px came out of the strip. At 375 with "Not saved" and Try again, the strip was left 64px and Page is 67px, so Page could never show whole and the chevron lost its cell. 5px gives the strip 70px: Page whole, and the chevron its 24px.
- Kind: unspecified (keeps polish 1's "one whole control beside the pinned end")
- Where: app/globals.css

## A6
- Choice: the track's screen-wide end fill (so the last control can rest at the strip's left edge) now applies at every width while the strip scrolls, not only under 768, and only once FloatingBar has measured it scrolling (data-more left or right).
- Why: with the grip, image mode at 768 no longer fits whole and scrolls; without the fill, its end rested with Duplicate cut in half. Keyed to left/right, not "not none", so the fill never widens a bar that fits from 768 up (the wrap is only as wide as it holds there).
- Kind: unspecified
- Where: app/globals.css

## A7
- Choice: the Storybook preview clears the kept spot before every story (a global beforeEach); spot stories keep theirs in their own beforeEach.
- Why: the spot is remembered across loads by design, so a story that moves the bar would otherwise move it in the next one, and the start-spot stories and every older play would depend on run order.
- Kind: unspecified
- Where: .storybook/preview.tsx

## A8
- Choice: Esc during a drag is caught on the document in the capture phase and stopped there, so no bar or layer handler sees it. Window blur and lost pointer capture cancel the same way.
- Why: criterion 8, "runs nothing else". A bubbling listener would let the bar's own onKeyDown fire Done or Exit first.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx (onGripDown)
