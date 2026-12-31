# Atelier findings: claude/rules-one-token

## Findings

- **A color change asked for one kind of thing is a token for that kind, not an edit to the places named** (Bernardo, Dec 30, 2026: "we should probably have tokenize these so that the color change takes affect on all the horizontal rules.. let's do that and make that a learning to bring into Atelier"). Earlier that day he asked for "any divider or top rule" in the header anchor's grey. The build changed the three rules in his screenshots, wrote the grey as `--color-concrete`, and left every other rule on `--fg`. He then had to ask a second time for the index rows, and a third for the other theme. What Atelier should do when a request names a kind of element ("any rule", "every divider", "all the buttons"):
  1. Find every instance of the kind in the rendered pages before changing one: list each box that draws it (borders and filled boxes both), not the selectors you remember. Here a search for borders missed two rules drawn as filled boxes: home's 2px `<hr>`, found in the browser, and the 2px rule over a case study's footer, found only by the Critic after the build had called itself complete.
  2. Give the kind one semantic token named for its job (`--color-rule`), pointing at the value's own token (`--color-concrete`). Every instance reads the job token and none carries a color of its own.
  3. Declare it where the theme's colors are declared and mix it from them, so both themes follow without a second declaration. Check each theme in a browser and say so.
  4. Pin it with a test that fails when a new instance is written with a color of its own (here: no `var(--rule-slab) solid` with anything but the rule token or pink).
  5. If the build leaves some instances out on purpose, name them to the owner in the reply as a choice, in his words for them, before he finds them.
- **The editor's canvas followed its own index, not the public page's, for the rows at a study's end.** A comment and a gate test both said hidden studies have rows "so every study has a way in while editing". The owner read it as a bug: the editor is where he checks what visitors will see. A rule that makes the editor differ from the public page needs his word, and a test that pins such a difference should quote it.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | PR 359 left index rows, page headings and home's rules Ink ("Every other slab is Ink"). Every horizontal rule is now concrete through `--color-rule` | production, by the owner | one small PR |
| 2026-12-30 | In edit mode the rows at a study's end walked the editor's index, hidden studies too, and a hidden study had rows of its own (`e2e/gate/case-end.e2e.ts`). They now come from the studies visitors see, and a hidden study ends with no rows, as its public page does | production, by the owner | one small PR |
