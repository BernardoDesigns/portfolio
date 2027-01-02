# Findings: claude/emoji-picker

## Findings

- In Next's app router React's root is `document`, so a React `stopPropagation` runs after every native `document` listener has been queued and can't keep a key from a library that listens there. Puck's hotkeys do (`monitorHotkeys(document)`, undo on any Cmd or Ctrl+Z, with no check for a typed field). A field inside the editor's chrome that wants its own undo needs a native listener on the field itself. Worth a line for the Builder: check where the root is before trusting a React handler to stop a key.
- A layer that holds an editor in state (the emoji layer here, the Link layer before it) outlives the thing it points at: the text can be let go, the block deleted, the editor destroyed, with the layer still up. The first Critic read found three of these in the new layer. The Link layer on main has the same ones and was left alone: it is not this build's. Worth a fix of its own.
- With the iframe off (the walks), the canvas is the page itself, so "a press in the canvas outside the text" is also every press on the bar. A listener on the canvas has to ask whether the press was on the chrome (`useCaretField` already does). The second read caught it; no test runs the editor without its iframe.
- The container's npm rewrote `package-lock.json` again (every `libc` line gone). This time the two entries were added by hand onto main's lockfile and `npm ci --dry-run` checked it. The finding from the proofread build stands.
- A browser test that proves "nothing happened" right after a key passes on the first read even if the thing happens a tick later. Prove the other side did happen (the field's own undo), then wait, then look.

## Reversals

None.
