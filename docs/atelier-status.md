# Atelier status

## Next

S9 (the editor kit) is in build, split into four PRs: A1 the key helpers and SignInDialog, A2 FloatingBar, A3 PageMenu, B BlockFrame, AddBlockLine, BlockPicker and SettingsPopover. The specs are `docs/specs/editor-kit-a1.md`, `-a2.md`, `-a3.md` and `-b.md`. A1, A2 and A3 are on main. B is wrapped and waits on Bernardo's hand check and review, which ends the kit. Next in the site window is the real-italics ticket (`docs/specs/real-italics.md`, branch `fix/real-italics`). The cms window wires B's pieces from the "For the cms window" list in B's PR. The cms window can now make Quote's attribution and role inline fields in `lib/puck/config.tsx`.

## Owed

- Loop video hand check on the Vercel preview once a published case study has a loop.
- The case study polish ticket owes two S6 minors: a call on the 12-column box height, because at 1280x800 the Before and After labels sit below the fold, and a fix to assumption A16, which still says a test fails after the cms window fixed it.
- The stash "blocks-1 leftovers" holds the blocks-1 `.atelier/` files. It is kept until Bernardo says to drop it.
- Film slab-fill and moon-slide on their first real page (home or /work), and the editor bar's bar-morph on /edit once the cms lane mounts the kit.
- The page that first mounts the theme switch owes pulling its pill flush with the right edge of the content width: the pill sits 5px inside its 44px hit area.
- The C10 import owes a look at ragged gallery rows and unequal cell widths with real screenshots, which the gap-on-seam geometry forces.
- The grain ticket owes the real tile: the stand-in noise stays until Bernardo sends the sketchbook scan.
- S9 A1 owes Bernardo's hand check in Storybook, a keyboard pass through the sign-in dialog with Esc returning focus to the opener. S9 A2 owes his hand check of the bar morph between the four modes, a keyboard pass through the bar, and the strip at 375, with Page sitting whole in the strip after a press. S9 A3 owes Bernardo's keyboard pass through the page menu in Storybook: Enter or Space firing an item, and where Tab lands after the menu closes, which no test run covers. S9 B owes his hand check on the whole-page story: Tab to the first captioned image, select it, set Full, press Done, and the resize snap by mouse and arrow keys. The films of resize-drag and resize-key are owed on /edit. The editor polish ticket owes, from S9: a pressed look for bar and menu controls, a pointer look for the add line's "+", whether the page menu at 375 hangs under Page, only the top corner points being Tab stops, the points' and handle's hit areas over the block corner, the square "+", three blocks each announced as "Image", the Divider's 6px frame button, the checkbox with no tick, the 13-press Shift+Tab path from a selected block back to the bar, and a later look at the 30 empty live regions. The cms wiring owes Undo after a width change and the whole-page story's inert Delete, Duplicate and reorder.

## Decisions

- 2026-12-10: Grain strength holds at 14% multiply in light and 10% screen in dark. Bernardo checked both on the first render.
- 2026-12-10: The seam grid is 13 lines on 12 columns, both outer edges closed, so a full-width image has a seam under each edge.
- 2026-12-10: Archivo and JetBrains Mono ship as variable Latin woff2 files, limited by font-weight ranges 400-600 and 400-700.
- 2026-12-10: New specs go in `docs/specs/`, one file per slug. The root `SPEC.md` is the cms lane's. Site owns `tests/site/`, which checks only site-lane files. Everything else under `tests/` and `e2e/` stays cms.
- 2026-12-10: The size factor for estimates is 1.0, from S3 (190 estimated, 183 actual), in place of the motion-lab 1.88. Later sessions use 1.0 until five PRs give a median.
- 2026-12-10: Storybook stories may use fixture data. The "no sample data" Never applies to the public site only.
- 2026-12-10: The `dark` class in the Storybook preview stays as a documented harness shim. The render harness cannot check `data-theme`, and nothing in `app/`, `components/` or `stories/` may read the class.
- 2026-12-10: The social row ships three links (GitHub, LinkedIn, email) from `app/(site)/site-config.ts` and renders any number. The X glyph is drawn and stays out of the config until Bernardo says it comes back.
- 2026-12-10: A transition the harness cannot film on Storybook is marked not filmable in its SPEC and gets an Owed line here naming where it will be filmed.
- 2026-12-10: Case study text never runs wider than 30 type sizes (about 75 characters), because the 7-column reading column held 85 at 1280. Images keep the seams.
- 2026-12-10: Gallery gaps are centered on seams, so cells in a row are unequal by half a gap. Ragged rows are left for the C10 screenshot check.
- 2026-12-10: Text selected on the case study header wall shows on a ground fill with foreground type.
- 2026-12-11: The editor is the page plus one floating bar that changes with what is selected, with no Puck sidebars, tabs or field panel. The kit in `components/editor/` is presentational, with no Puck or `lib/` imports, no portal and no new dependency, and the cms lane wires it.
- 2026-12-11: A split SPEC is one spec file per PR, with the agreed criteria moved over word for word. Spec files land in their own PR and the build PRs stack on it, so specs stay out of the size count.
- 2026-12-11: The sign-in dialog keeps its 40 percent Ink veil, its button filled at rest and its waiting button at 40 percent, as in the sketch, and the direction's Ink line lists all three. Its ⌘ and ⇧ marks are drawn glyphs, because the Latin mono file has neither.
- 2026-12-11: The editor bar reads previews, undo, redo, Page, save status, Publish. Under 768px the status and Publish are pinned and the rest scroll, each control whole or out of view by CSS scroll-snap, with a chevron where there is more. A disabled control fades its label, never its focus ring, and a disabled Publish is an outline. Script may measure the bar's content width and its strip and never sets a scroll position. The direction's palette lines name every place the bar, its page menu and the kit's other pieces draw a color, hover fill and focus ring included. A block's frame is a Tab stop in page order, Enter or Space selects it and Esc deselects. Esc always closes the open layer first (page menu, settings popover, block picker) and runs Done only when none is open. The kit holds no layer state, so the parent passes the bar which layer is open, returns false from `onDeselect` after closing one, and routes Esc from its edit root.

## Splits

- None split, one PR each, counted lines against estimate: S3 about 183 against 357 (hard stop 400), S4 about 257 against 261 (hard stop 400), S5 part 1 about 57 against 88 (stop line 350), S6 about 141 against 155 (stop line 350).
- S9 split into three PRs on a specs PR, decided 2026-12-11 after the first pass counted 422 for the first slice: A1 the key helpers and SignInDialog, about 128 against 110; A2 FloatingBar and PageMenu, estimated about 320; B BlockFrame, AddBlockLine, BlockPicker and SettingsPopover, estimated about 290. Stop line 350 each. A2 counted 412 once its lines were unpacked, so PageMenu split out to A3 the same day: A2 the bar alone, 324 against about 275, and A3 the page menu, 126 against about 130. B came to 336 against about 290, with two criteria added after its first pass.
