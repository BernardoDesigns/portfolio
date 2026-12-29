# Five phone bugs: link address, text tools, publish dot, Back to top, zoom

Bernardo, Dec 29, 2026, from his iPhone, with five screenshots:

1. "Setting links from mobile doesn't take I tap set link twice and nothing happens"
2. "the menu bar covering the content block which blocks me from editing anything that needs to be edited.. this has to be fixed because it makes editing on mobile almost impossible"
3. "the ios UI covering the publish dot.. we need a fix to make sure this doesnt happen on mobile ios or android"
4. "the back to top arrow too early.. this is my initial view with no scrolling, the expected behavior is the scroll to top button only shows up after you have scrolled a certain amount.. I leave it up t you to decide what that amount is"
5. "fuzzy images on zoom.. I am assuming because its using the lower resolution images optimized for smaller screens so we need to think about how best to let users zoom in and see the detail"

On 5 he was asked on a card (stop the zoom at the file's real detail, keep bigger files for the zoom, or both) and answered: "I like option A but I want you to run an auto upscale to the images that are already uploaded so I dont have to do repeat work". Option A was both. The upscale of files already uploaded moves published content, so it is its own step with his word on the files: not in this pull request.

## 1. Set link

- Cause: his screenshot shows the address `www.github.com/bernardodesigns` and the refusal line under it. An address with no `https://` was refused, so Set link looked dead. It was not about touch.
- An address typed the way people say it gets what it left out: a site's name gets `https://`, an email address gets `mailto:` (`asHref` in `lib/puck/link-layer.tsx`). What is stored is the whole address.
- The image block's Link field (Settings) takes the same addresses the same way.
- The address field asks the phone for its web address keyboard, with no capitals and no autocorrect.
- What is no address is refused in words as before: `javascript:`, plain words, a name with no dot. `isSafeHref` is unchanged and still the judge.

## 2. The text tools on a phone

- Cause: the tools were placed by the window's height. A phone's keyboard covers the window's foot without making the window shorter (iOS), so "the bottom" was under the keyboard, and for a block taller than what was left the tools were laid a fixed distance over that bottom: on the lines being typed.
- The part of the window in view is read from the visual viewport (`spanFor` in `components/editor/viewport.ts`): the tools are placed in it, and placed again when it changes size or moves.
- For text typed in by touch (`(pointer: coarse)`), the tools are never over the text: beside it, over or under, when there is room there in view; else docked at the top of the part in view, the far end from the caret, which a phone keeps just over its keyboard.
- Docked, the canvas gives way so the caret's line is clear of the tools: once for each move of the caret and whenever the part in view changes size (the keyboard comes up), never on a scroll, so the page can still be scrolled past the caret and back. Not while words are selected.
- Known, and only a real iPhone can say: if iOS pans the view as a step of its own after the keyboard has come up, and that leaves the caret in the top 72px, the tools are over its line until the caret next moves.
- Known: a pinch while the tools are docked changes the view's height, so it counts as a keyboard and the page gives way to the caret once more. And a caret that has no box of its own and stands just before a wrapped piece of marked text is placed a line low, so the page may not give way for it.
- Known: with the canvas at its very top and the caret in the first 72px of the view, nothing can give way, and the docked tools are over that line until the page is scrolled.
- With a mouse nothing changes.

## 3. The publish dot

- Cause: while a field has focus iOS floats its own bar (two arrows and a tick) over the window's foot, keyboard up or not, and tells the page nothing. The dot was parked under it.
- While a field is typed in on a touch screen, the page's root carries `data-touch-typing` and the dot parks 72px higher (the bar is about 56px tall with 16px under it). It comes back down when the field is left. The chip itself watches for it (`useTouchTyping`), so it holds on a case study, on home and on photography, and for the fields of a Settings box as well as text on the page.
- Behind a full keyboard the dot stays where it was, as decided Dec 20: it never rides up over what is typed.
- Android: its keyboard makes the window shorter, and the dot is parked from the window's foot, so it already sat over the keyboard. The 72px applies there too, harmlessly.

## 4. Back to top

- Cause: the dot shows once the header has scrolled away, or once the footer is in view (for a study too short to scroll). The footer was found as "the next thing after the dot's band", and since Dec 28 that is the enlarged view, closed: it has no box, and an empty box reads as the window's top. So the footer was always "in view".
- The footer is the next thing after the band that is drawn and in the page's flow.
- My choice of the amount, as he left it to me: the dot shows once the whole header has scrolled out of view, as it was meant to. And never on a page that has not been scrolled at all, however short.

## 5. Zoom

- The enlarged view already opened the largest file kept. The slide in his screenshot is 878 pixels wide; at 4× on a phone each of its pixels was spread over almost two.
- **The zoom stops at the file's own pixels**: one pixel of the file to one of the page (`reachOf` in `components/case/lightbox.ts`), and never past 4×. The steps are the usual ones well short of that, then the image's own last step ("2.3×"). A click, the row of steps, the keys, the wheel and a pinch all stop there.
- An image already drawn nearly pixel for pixel (it would zoom by less than 1.25×) has no zoom: no row of steps, no zoom pointer, and a click on it does nothing. On a wide desktop window that is most images under about 1700 pixels wide.
- **New uploads keep a larger file**: a still's long edge is kept up to 3840 pixels (it was 2560). A page draws nothing wider than 2560 pixels, as before: a base wider than that gets a 2560 copy, and a page's `srcset` stops there. Only the enlarged view opens the larger file. Animations stay at 2560.
- Known: the limit a page draws is by width. A tall image used to be at most 2560 high (a 3000 by 4000 photo was kept 1920 wide); a new one can reach a page up to 2560 wide, so a tall new upload can be sharper and heavier on a large screen than one uploaded before.
- Cost: an upload wider than 2560 takes about twice as long to prepare (about 2.6 s against 1.2 s here) and about 1.8 times the room in the repository.
- Nothing already uploaded changes. Files uploaded before today have what they have until the upscale step.

## Not in this pull request

- The upscale of images already uploaded (his ask; it moves published content, so it needs the files named and his word).
- A real iPhone and a real Android: no keyboard and no iOS bar exist in the test browser. Owed to him on the eyeball list.

## Gap test

1. What if the address is an email? It gets `mailto:`.
2. What if it is plain words with a dot ("two words.com")? Refused: an address has no spaces.
3. What if the phone is pinched in? The whole window counts, as for the dot's lift.
4. What if the text is short and in view? The tools sit beside it, as before.
5. What if a desktop has a touch screen and a mouse? `(pointer: coarse)` is the primary pointer: a mouse-first laptop is not coarse, and keeps the desktop placing.
6. What if a study is too short to scroll at all? The dot never shows there now. Before Dec 28 it showed at once. With nothing to scroll there is no top to go back to.
7. What if an image's size is unknown (an https image with no width)? Its natural size is read; with none, the usual steps.
8. What if the window is resized while an image is open? Its reach and steps are read again.
9. What if an older base is exactly 2560 wide? Its family and `srcset` are as they were: 2560 is not a copy of itself.
10. What does the photography page do with larger files? Its uploads go through the same pipeline, so a new photo keeps up to 3840 too, in private storage; its grid draws no larger file than before.
