# Atelier findings: claude/lightbox-pan

## Findings

- The enlarged view's spec named the trackpad's moves as "pinch" and "drag" and never said what two fingers swiping do, so the wheel handler took every wheel event as zoom. On a Mac a swipe is how a zoomed thing is moved, and the owner read it as "pan does not work". A spec's table of inputs has to name the gesture a person will actually make on each device (trackpad: swipe; wheel: notch), and no browser test dragged or swiped a zoomed image until this one.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | In the enlarged view every wheel event zoomed (Dec 28). A trackpad's two finger swipe now moves a zoomed image; a pinch, Command or Ctrl with the wheel, and a wheel's notch still zoom. At fit a swipe does nothing | production, by the owner on his Mac | one PR |
