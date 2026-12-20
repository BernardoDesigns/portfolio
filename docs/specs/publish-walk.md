# The publish walk

Bernardo's ask (Dec 19, 2026): when Publish is refused, walk him to each problem and show only that one's fix; once it's fixed, move on to the next. Sketches: `portfolio/publish-walk/s-1` to `s-5` (light, 1440 and 390). A carry: the `PublishWalk` component is site lane (kit), the wiring cms, one PR.

Publish stays strict. Nothing here lets an empty slot go live.

## The rule

1. A refused Publish no longer lists every problem. The slot under the bar shows one: where it is ("Image (block 4)") and what to do ("no picture yet. Click it and choose a file.").
2. Order: the header first (title, then cover), then the page from the top.
3. Each step chooses its element as a click would and scrolls it to the middle of the canvas. A step whose fix is in Settings (a Vimeo or Figma link, a before or after picture) opens Settings too. Focus stays in the walk.
4. The editor checks the page again after every edit. A step that's fixed shows a tick, and a beat later (0.7 s) the walk moves to the next open one.
5. Back and Next move by hand. Show all lists every step, each a jump; fixed ones fold into one "N done" line. One at a time goes back.
6. When every step is fixed: "All N fixed. Ready to publish." The bar's Publish checks everything again.
7. Two kinds only Publish can see mend: a Vimeo link that no longer resolves and a picture uploaded to another study. They stay open until the next Publish.
8. Esc ends the walk. So does a press on the page's empty ground (the phone's way out). Publish ends it and starts a new one if anything is still wrong.
9. A refusal that isn't about the study's content (a draft that can't be read, a sample study) stays a plain line, as before.

## Where it lives

- `lib/content/publish-steps.ts`: `toSteps` turns the schema's lines into steps with the block to go to and a `key` per slot; `stillNeeded(doc)` runs the publish-mode parse in the browser. `checkForPublish` returns `steps` beside `problems`.
- `lib/puck/walk.ts`: the walk's state (`startWalk`, `recheck`, `nextOpen`, `allDone`).
- `lib/puck/chrome.tsx`: `goTo(block, settings)` and `onGround`.
- `lib/puck/layer.tsx`: `WalkLayer` renders the kit's `PublishWalk` in the publish slot.
