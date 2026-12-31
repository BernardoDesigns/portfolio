## Findings

- A browser test pressed a button that was off with `force: true`. That skips Playwright's wait for the button to stop moving. The menu moved with its block a few frames later, so now and then the press landed on the page. Instead: send such a button its click with no aim (`dispatchEvent("click")`), or wait until it stands still.
- Steps in a test ran closer together than the 250ms the editor's history needs, so two changes became one step and Undo went back too far. Instead: before a change that has to be its own step, wait out the one before it.
