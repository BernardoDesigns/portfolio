# A long press into the editor from a case study page

Gaps: 1, 1 answered
- Gap 1: Where does the press count, given that a long press on text or an image is how a phone selects words and saves pictures? | answer: "Anywhere, on your phone only" (a browser that has opened the editor before) | Bernardo, 2026-12-30 14:07

Bernardo, Dec 30, 2026: "on mobile there should be a way to enter the editor from a case study page.. ideally a long press anywhere on the page will use the same animation that holding the scroll button does on the home page".

## What it does

On a case study page (`/work/<slug>`), on a touch screen, in a browser that has opened the editor before: a finger held still anywhere on the page fills home's pink ring around the finger, and when the ring is full the editor opens for that study.

- The ring and its numbers are home's, through the Under Construction page's door (`components/oopsie/door.ts`): it starts 250ms after the finger lands, fills in 1500ms, drains in 250ms, and lets go when the finger drifts more than 10px. 16px thick, 40px from the finger's middle, the unfilled part at 25 percent. With reduced motion it fills in thirds.
- It goes where Cmd+Shift+E goes: the draft sheet comes down, then `/edit/work/<slug>`. Signed out, that is the sign-in, and the study's editor after it.
- "Has opened the editor before" is the mark the edit pages already leave in the browser (`edit-known`). It is not the session: a phone whose sign-in ran out still gets the ring, and signs in.

## Who gets it, and who does not

| Browser | Case study page |
| --- | --- |
| A phone or tablet that has opened the editor before | The hold is armed. The phone's own long press (select text, save image, link preview, the press menu) is off on the page. |
| Any other phone or tablet, a visitor's | Nothing. No ring, no listener on the finger, the phone's own long press as it was. |
| A mouse | Nothing. The key stays the way in. |

A new phone gets there once from home (hold the scroll dot) or from `/edit`. After that every case study page has the hold.

Not on home (it has its dot), the work list, the photography page or the 404. He asked for a case study page. The 404 and the Under Construction page can be served at a study's address; the hold is armed only when a study is drawn on the page.

## Gestures

| Gesture | Where | What happens |
| --- | --- | --- |
| Finger down, held still | anywhere on the page | After 250ms the ring shows around the finger and fills. |
| Still held when the ring is full | anywhere | The draft sheet comes down and the editor opens. Once: a second hold on the way starts nothing. |
| Finger lifts before it is full | anywhere | The ring drains and goes. Nothing opens. |
| Finger lifts after a third of the ring or more | on a link, or an image that opens larger | The link is not followed and the image does not open: that press was the hold's. Only the click that comes right with that lift (within 400ms) is taken; the next tap is the page's. |
| Finger lifts sooner (a tap, a slow tap) | on a link or an image | The tap is the page's, as before. |
| Finger moves more than 10px | anywhere | The hold lets go: it is a scroll or a swipe. A slide show still swipes, the page still scrolls. |
| A second finger | anywhere | A pinch, not a hold. Nothing starts. |
| Finger down, held | on an embed or a video's player | Nothing: a finger's events stay inside the frame. Not possible from the page. |
| Finger down, held | on an image opened larger (the lightbox) | Nothing. It is drawn over the ring and the sheet, so a hold there would open the editor unseen, and it has its own drags and taps. Close it first. |
| Finger down, held | on a before and after box | Nothing. A finger resting there is about to drag the grip. |
| Long press | anywhere, while armed | No press menu, no text selection, no image menu. |
| Back, from the editor or the sign-in | | The page returns with an empty ring and the hold armed again. |
| Mouse press and hold, hover, keyboard | | Nothing new. Cmd+Shift+E as before. |

## Not covered

- An iPhone's own long press could not be tried here: the test browser has none. Whether iOS still starts a selection or a link preview under the ring is the check owed on his phone.
- An iPhone lifting an image or a link to drag it (a long press, then a move) is not switched off. It may end the hold; same check.
- A tablet whose first pointer is a finger, used with a trackpad: while armed, its right click menu and text selection are off on the page too. The hold itself still needs a finger.
- No browser test for a second finger, for Back from the editor, or for reduced motion: the door's own tests and its code cover the first and last, and Back was read, not run.
