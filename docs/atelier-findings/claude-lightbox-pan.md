# Atelier findings: claude/lightbox-pan

## Findings

- The enlarged view's spec named the trackpad's moves as "pinch" and "drag" and never said what two fingers swiping do, so the wheel handler took every wheel event as zoom. On a Mac a swipe is how a zoomed thing is moved, and the owner read it as "pan does not work". A spec's table of inputs has to name the gesture a person will actually make on each device (trackpad: swipe; wheel: notch), and no browser test dragged or swiped a zoomed image until this one.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-29 | In the enlarged view every wheel event zoomed (Dec 28). A trackpad's two finger swipe and a plain wheel now move a zoomed image (the two send the same event, and telling them apart by their numbers differs by browser); a pinch and Command or Ctrl with the wheel still zoom. At fit a swipe or the wheel does nothing | production, by the owner on his Mac | one PR |
| 2026-12-29 | A mouse click on the open image walked the zoom steps, and the pill said "Click to zoom" and "Click to fit" (his pick of Dec 28). His words now: "click to zoom should only be on mobile surfaces". A click does nothing there, the pill is gone from the open image, and a finger's double tap still zooms | production, by the owner | part of one PR |
