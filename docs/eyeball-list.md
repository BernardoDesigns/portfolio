# Eyeball list

The checks that need Bernardo's real eyes, real phone or real accounts. Work ships on green ("merge then check", Dec 16), and the check half lives here.

How it works: a pull request that owes Bernardo a check adds its line here, in the same pull request. The `pr body` check refuses the PR until it does (`lib/checks/check-pr-body.ts`). When Bernardo has tried something, he says so in any thread and the line moves to Done with the date. If a check finds a problem, it becomes a quick fix and the line stays until the fix is tried. This file moved into the repo on Dec 26 2026, so every thread in every project reads the same list.

Everything below is on the live site. Started Dec 18 2026 from PRs 175 to 198.

Sorted Dec 19 2026 (Bernardo's pick). **Before launch** is owed: what a visitor sees, plus the few editor checks your case study writing depends on. **When you pass by** is not owed: tick a line if you happen to be there. New lines: a thread adding one puts it under Before launch only if a visitor would see the problem or it could block publishing; otherwise it goes under When you pass by. Bernardo can move any line either way by saying so.

# Before launch (13 checks)

## On your iPhone

- [ ] **Camera icon.** In the header and the footer, and in the plus list on your iPhone: the photography link is a camera, drawn in the same line as the envelope beside it. Light and dark. (PR 298)
- [ ] **Camera and mail icon size.** In the header, the footer, the plus list on your iPhone and the locked page: the camera and the envelope stand as tall as the LinkedIn square beside them, and neither looks too big. Light and dark. (PR 300)
- [ ] **Back to top on Photography.** Scroll down the photography page on your Mac and your iPhone: the Top dot comes in at the bottom right, stays there, parks over the footer, and a press takes you back up, as on a case study. (PR 302)
- [ ] **Edit dot after the iPhone keyboard.** On your iPhone, home in edit mode: tap the sentence. The page should not zoom in. Type, tap the check: the dot stays in the bottom right corner, also after scrolling down and back up. Pinch still zooms. Not testable off a real iPhone. (PRs 221, 222)
- [ ] **Preview before a study opens.** On home and at the end of a case study, tap a row: a drawer comes up with the client, year and summary. Swipe it down to close, and the page behind stays still. Tap "Tap to open" and the title slides in. iPad too. (PRs 224, 225, 227, 229, 236, 241)
- [ ] **Phone menu.** Tap the plus in the header: the links pour down and the plus turns into an X. Tap one: the row fills, then it opens. The logo and "Bernardo" sit well in the bar. (PRs 230, 231, 245, 246)
- [ ] **Icons in the phone menu.** On your iPhone, tap the plus in the header, in light and in dark: each row should read icon, name, arrow, with the four icons lined up under each other. (PR 290)
- [ ] **Mail icon on the locked page.** With the site locked, open it signed out on your iPhone and your Mac: an envelope sits left of the theme switch. Tap it: your mail app opens a new message to you. (PR 292)
- [ ] **Locked page and the way in.** Signed out with the site locked: rub the print and it inks in. Hold it still for 1.5 seconds: a pink ring fills around your thumb, no iOS menu pops up, and sign-in opens. Same ring on home's scroll dot. (PRs 243, 259, 260, 263)
- [ ] **Ask the map in a case study.** iPhone and iPad: it loads, takes the page's light or dark, has no scrollbar of its own, and its full map step works. (PRs 250 to 252, 255, 258)
- [ ] **The lines in a case study's header.** iPhone, iPad and Safari: open a study and the flat lines draw once, edge to edge, 55px tall, in a softer grey than the title. Draw a finger sideways across them and thick goes thin and thin goes thick there, then they settle back. A scroll up or down that starts on them still scrolls the page. (PRs 270, 272, 275, 294, 295)
- [ ] **Labels over the eyebrow.** Once a study has labels: they sit on their own line on the study and in the preview drawer on a real iPhone. (PR 268)
- [ ] **Old Bellwether links.** Click an old link, such as bellwetherdesigns.io/projects/humblebundle: it lands on the matching study. From the cloud I could see only the first hop, to bernardodesigns.com with the path kept. (PR 267)

# When you pass by (68 checks, not owed)

## On your iPhone

- [ ] **Sign-in dialog.** Hold the scroll dot on home for 1.5 seconds. The dialog shows Cancel, no "Password" label and no keyboard hint, and Cancel takes you back. On an iPad with a trackpad the hint should stay hidden too. (PRs 176, 203)
- [ ] **Hold the dot, Safari quirks.** While holding, Safari should not select text or pop its callout bubble. (PR 175)
- [ ] **Home screen icon.** Share, then Add to Home Screen: the B icon looks crisp, not soft. Delete it after. (PR 198)
- [ ] **Long bars on the phone.** Tap an image in a case study: the image tools show an arrow at the right, and one tap on it slides the bar to the hidden tools. (PR 199)
- [ ] **No keyboard hint on Exit edit mode.** In edit mode on the phone (and an iPad if handy), open Page: the item reads just "Exit edit mode", with no ⌘⇧E beside it. Checked in simulated touch screens only. (PR 200)
- [ ] **Work from a case study in edit mode.** On the phone, in a case study in edit mode, tap Work in the top bar: you land on the index, still editing. Tested with simulated taps only. (PR 208)
- [ ] **Delete a text block.** On the phone, in a case study in edit mode, tap into a text block, tap the arrow until the strip reaches its end, tap Duplicate, then tap into the copy and tap Delete. Tested with simulated taps only. (PR 210)
- [ ] **Case study end in edit mode.** On the phone, in a case study in edit mode, scroll to the end: tap a row (you land in that study, still editing), then tap Top (the page rides back up). Tested with simulated taps only. (PR 211)
- [ ] **Row menu on the phone.** In edit mode on home, tap a row's three dots, also right on their edge: a drawer comes up, never the small desktop menu. The footer doesn't show through it, a swipe down closes it, and the dots go back to rest. (PRs 249, 253, 254, 257)
- [ ] **Reduce Motion on.** With it on, home's four big lines fit the phone's width. (PR 235)
- [ ] **Slide show on the phone.** Open a study with a slide show: swipe it. It stops on each image, pips show under it (no arrows), the caption changes with the image, and swiping past the last image comes round to the first. Tested with simulated touches only. (PR 296)
- [ ] **iPad, if you have one handy.** In edit mode the bar has no preview icons, with or without a trackpad attached. (PR 199)

- [ ] **Unpublish on the phone.** On a throwaway study that's live, open the bar, tap Page, tap Unpublish: it says it's off the site, and its index row goes dim. Tested with simulated taps only. (PR 215)
- [ ] **Index labels on the phone.** In edit mode on home, a row with edits waiting shows the pink dot, "Unpublished changes" and the year on one line. It fits with only a few pixels to spare. (PR 215)
- [ ] **Publish walk on the phone.** In a throwaway study with an empty block, tap Publish: it says "1 of N" and picks that block; Show all opens a list that scrolls inside itself past six rows; a tap on the page's empty ground ends the walk. Tested with simulated taps only. (PR 216)
- [ ] **Top dot on a real iPhone.** On a case study in Safari, scroll past the header: the Top dot slides in at the bottom right corner (no label), and in edit mode it sits just above the editor dot. At the end it rests on the right above the footer; press it and no floating dot flashes on the way up. (PRs 218, 219, 220)

## In Safari on the Mac

- [ ] **Slide show in Safari.** On a study with a slide show, press the right arrow past the last image and the left arrow before the first: it comes round both ways with no jump back through the others, and a two-finger swipe on the trackpad moves it too. (PR 296)
- [ ] **Start over on Under construction.** The button fills from the bottom under the pointer. (PR 269)
- [ ] **Grey placeholders and index labels.** In edit mode, an empty block's grey box and the pink dot with "Draft" or "Unpublished changes" look as in Chrome. Firefox too, if it's open. (PR 215)
- [ ] **Floating Top dot in Safari and Firefox.** On a case study, scroll past the header: the Top dot slides in from the left in the bottom right corner, fades out as the end rows arrive, and rests on the same line above the footer. (PRs 218, 219)
- [ ] **Dark moon.** In dark theme the moon's top tip no longer looks low. Worth one look on a non-Retina screen too if you have one, since half a pixel lands differently there. (PR 185)

## Signed in to the editor on the live site

- [ ] **Password manager on sign-in.** Signed out, press Cmd+Shift+E on bernardodesigns.com. In the "Enter Content Manager" dialog your password manager should offer the saved password. If it offers nothing, save the password once for bernardodesigns.com under the name "editor" (the old one was saved for the vercel.app address), and in Chrome turn on the iCloud Passwords extension when it asks. (PR 304)
- [ ] **One sheet on the way in.** Signed out, press Cmd+Shift+E on a public page, wait for the sheet, then type the password. The editor should open with no second sheet. (PR 304)
- [ ] **Title animates in edit mode.** On the edit home, click a case study row. The list fades, then the study's title slides in from the left and the rest of the header fades in, as it does signed out. Do the same from a row at the end of a study. (PR 304)
- [ ] **Pinned edit dot.** In a case study's editor, select a block. A pencil dot should sit on the middle of the block's top edge, clear of the corner points and the left handle, and your mouse should still wear its own dot. Scroll with the wheel and the trackpad: the pin and the menu under the block should stay on the block with no trailing. Click away and the pin goes. (PRs 304, 305)
- [ ] **Move photos on the roll.** On the photography page in edit mode, drag a photo's grip onto another photo: the one under the pointer gets an outline and the photo lands there. Drag one from the very bottom toward the top of the window: the page should scroll under it. (PR 305)
- [ ] **Send to top.** On any photo but the first, hover the up arrow (it says "Send to top") and click it. The photo is first, and after Publish it is the first on the public page. (PR 305)
- [ ] **Send to top, staying put.** Scroll to the bottom of the photo roll and click the up arrow on a photo. The photo leaves, the page does not jump to the top, and the next photo's up arrow is right there to click. (PR 306)
- [ ] **Menu and pin on a scroll.** In a case study's editor, click the summary under the title: a pencil dot sits on the middle of its dashed top line. Scroll with the trackpad: dot and menu stay stuck to the text with no flutter. Do the same with an image block selected. (PR 306)
- [ ] **Photography behind the password.** In the photography editor, Page, "Hide this page…", then "Hide page". In a private window open /photography: it asks for the password, and the right one lands on the photos. Paste a photo's own address in another private window: it shows the 404 page. Then "Show this page". (PR 307)
- [ ] **A password link with the whole site locked.** With the site locked and photography locked, open /photography in a private window: it asks for the password and the right one shows the photos. Do the same with a locked case study's link. Then open home in that window: Under construction. (PR 308)
- [ ] **The hidden page.** Open a locked study's link or the hidden photography page in a private window: "Oopsie / Page hidden" over the print, as the 404 looks, with "Enter password". Press the print: the pieces gather into SHH. "Enter password" opens the password dialog. Look at it on the phone and in dark too. (PR 310)
- [ ] **Copy link.** On home in edit mode, open the dots of a study that is hidden from the index or locked: "Copy link" is first under "Right away". Press it, then paste somewhere: it is the study's public address. The same in the Page menu of that study, and of photography while it is hidden. Try it on the phone too. (PR 310)
- [ ] **The camera on Under construction.** With the whole site locked, open home in a private window, on the computer and the phone: the camera stands left of the envelope. With photography hidden it leads to "Page hidden", and "Enter password" opens the password dialog. (PR 310)
- [ ] **A better copy takes its photo's place.** In the photography editor, drop a file with the same name as a photo on the roll: that photo changes where it stands, the count stays, and nothing moves. Then Publish. (PR 311)

- [ ] **Before and after in one drop.** In a throwaway study, add a Before / after and drag two photos from Finder onto it at once: the first by file name is Before. Open Settings and drag the Before row's grip onto the After row: the two images trade places on the page. Tested with made-up files and made-up drag events only. (PR 297)
- [ ] **Drop images on a slide show.** In a throwaway study, add a Slide show and drag three or four photos from Finder onto it at once: the block gets a dashed line while you hold them over it, they arrive one by one under "Image 2 of 4", and you can type a caption under each. Publish the throwaway and look at it signed out. Tested with made-up files and a local store only. (PR 296)
- [ ] **Reorder slides with the mouse.** Select the slide show, open Settings, and drag an image's grip above another: the order changes on the page. Tested with the arrow keys only. (PR 296)
- [ ] **A new label is not ticked.** In a study's labels, type a new label and press Enter: it joins the list with an empty box and the study's line does not change. Close the picker, open another study: the label is offered there too, unticked. Tick it on one, then delete it with its x. (new label unticked PR)
- [ ] **Delete a label.** On a throwaway study, open the labels over the eyebrow, type a new label, then press the small x after it: it asks first and names the other studies that lose it, Keep it changes nothing, Delete label takes its row away. Then give two throwaway published studies the same label, delete it from one, and see it gone from the other on the live site about a minute later. On the iPhone the x is easy to hit and not easy to hit by mistake. (delete label PR)
- [ ] **The pointer turns into the edit dot.** Signed in, on a public page, rest the mouse and press Cmd+Shift+E: once the sheet is down your arrow shrinks and the pencil dot grows in its place, and the dot stays there, without moving the mouse, until the sheet clears to the editor. No second arrow shows on top of it. Try Chrome and Safari. (sheet pointer PR)
- [ ] **A long bio on home.** In edit mode on home, type a bio longer than 240 characters: it saves (no "240 at most"), and the lines wrap under your name without touching the story lines, on the Mac and on the iPhone. (bio limit PR)
- [ ] **Draft sheet, in and out.** On a public page press Cmd+Shift+E: the sheet comes down over the page, says "You’re on the draft.", and clears to the editor after about 3 seconds. Then Page, Exit edit mode: it frosts over the editor, says where the draft stands, and lifts off the public page. Try both once in Safari and once on the iPhone (hold the dot on home, sign in). (PR 285 and its wiring)
- [ ] **Stop a real publish.** With BUILD_STOP_TOKEN set on Vercel: publish a throwaway study, press Stop, and the site keeps the version before. Only a fake Vercel has been stopped so far. Also on Safari and an iPhone: Stop shows first, gives way to Publishing after 3 seconds, and a tap brings it back. (PR 276)
- [ ] **A preview's draft stays on previews.** On PR 281's preview link: open a case study that has an unpublished draft on the live site, type a word, wait for Saved. Then open the same study in the live editor: its draft is as you left it. (PR 281)
- [ ] **Make the two new checks required.** In GitHub, Settings, Rules, "main checks": add `shared files` if two builds on one file should block a merge, next to `pr body`. Until then they show red and nothing stops a merge. (PRs 282, 283)
- [ ] **After a stop.** Publish stays off until something is edited. Say if you want a "publish it anyway". (PR 276)
- [ ] **The header lines on the editor canvas.** Same look and same turn under the pointer as on the page. (PRs 271, 275, 294)
- [ ] **Top dot in the editor.** In a case study in edit mode, scroll past the header: the Top dot floats 12px above the editor dot, on its line, and a press rides the canvas up. (PRs 218, 219)
- [ ] **Upload progress.** Put a large image in a case study on the live site: the number climbs, the line sweeps, the picture lands. Phone and Mac. (PRs 255, 256)
- [ ] **Pencil dot only where you can edit.** It shows over words and blocks, and the normal pointer is back over buttons, links and empty page. (PRs 228, 239, 264)
- [ ] **Raised unit on hero numbers.** The unit shows small and raised until you click in. Known quirk: clicking right on the small unit can drop the caret mid-word. Say if that bothers you. (PR 184)
- [ ] **Focus look.** Open the bar from the dot with the mouse, then press Shift: nothing gets an underline. Press Tab: it does. (PRs 188, 190)
- [ ] **Edit on a reshaped image.** Pull an image taller, then open Edit (crop) on it. The crop layer should size itself to the photo, with no dark bands. Use a throwaway study. (PR 191)
- [ ] **Vimeo player in a reshaped box.** A video with player controls, pulled to a new shape, is fitted and not cropped. (PR 191)
- [ ] **Narrow divider beside another block.** Narrow a divider and drag a block beside it on the same row. (PR 182)
- [ ] **Eyebrows in the editor.** In edit mode an eyebrow shows in Title Case while you type it in lowercase, same as the public page. (PR 213)
- [ ] **Pointer over links.** In edit mode on a case study, home and photography, the edit dot gives way to the normal hand over every nav link: the bar, the footer, index rows. Tested by the gate on sample studies; try it on your real ones. (PRs 179, 208)
- [ ] **Photography, your own photos.** Open Photography in edit mode. Drag ten or so photos from "Flickr photos" on your Desktop onto the dashed strip. The line counts them through, and they land at the top in the order Finder had them. Drag one by its grip, remove one with its x, type a line under one. Publish. Then, signed out or in a private window, the live page shows your photos, twelve to a page, with the arrows under them, and nothing links to Flickr. (PR 299)
- [ ] **Photography, the big drop.** Drop all 93 at once. It should work through them without stopping; say if it stalls or the browser complains. This was only tried with small made-up images. (PR 299)
- [ ] **Photography pages on your phone.** On the live site after the Publish above: the arrows under the photos are easy to tap, and turning a page lands you at the top of the next one. (PR 299)
- [ ] **An animated GIF.** In a throwaway study, add an Image block and upload a real GIF. It plays in the editor, the Edit tool is greyed out, and after Publish it plays on the page. Say if it looks soft, stutters, or took long to upload. Only a three-frame test GIF was tried. (PR 301)
- [ ] **A GIF with motion turned down.** On your iPhone or Mac, turn on Reduce Motion in Accessibility settings and open that page: the GIF shows its first frame and does not move. (PR 301)

## In your local Storybook

- [ ] **Fingerprint mark story.** Pull main, open Home/FingerprintMark, flip the toolbar to dark: the mark stays faint and takes the light text color. Only light was shot. (PR 198)

## Needs a real outside account or link

- [ ] **Let the nightly test run open pull requests.** On GitHub, in the portfolio repo: Settings, Actions, General, then at the bottom tick "Allow GitHub Actions to create and approve pull requests" and save. Without it the nightly run goes red when it finds a test that fails now and then.
- [ ] **A live Figma prototype in the Figma block (only if a case study uses one).** Paste a real share link and see it run inside the frame, not clipped. (PR 182)
- [ ] **A real published Make project (only if a case study uses one).** Paste a figma.site link, press "Run it here" on desktop, and it runs in the block. (PR 195)
- [ ] **A non-prototype Figma link that fails.** You mentioned one. Send it to the CMS thread when you hit it. (PR 194)

# Done

- [x] **First real lock on the live site.** A throwaway study was published, locked while still listed, and deleted on Dec 24 between 10:56 and 11:03 AM ET. The commits show its text and images left the repo and only its card stayed. (PRs 247, 248) Read from the repo by Claude, Dec 25.
- [x] **Locked pages answer 503 on Vercel.** Asked the live site while it was locked, Dec 25, 11 AM ET: every normal address did. One hidden kind of address didn't; PR 265 fixed it and was checked live the same day. (PR 260) Checked by Claude.

- [x] **Centering on the real iPad mini.** Upright and sideways, open home and a case study: the scroll button, titles, text and images sit in the middle. Measured 0px off in Chromium only, not Safari. (PRs 233, 234) Bernardo, Dec 23 6:12 AM ET: "it looks good" (his phone and iPad).
- [x] **Real Flickr photos.** /photography shows your latest 20, each the same width. First seen on the preview only. (PR 178) Bernardo, Dec 19 9:39 AM ET (card).

- [x] **Tags in Settings.** On a case study, open Page, then Settings: the Tags field shows the approved tags with commas between them. Type the same tag twice and it says so in words. If a study had an unpublished draft before Dec 18 1:40 PM ET, its Tags field may still show the old ones: retype them. (PR 206) Bernardo, Dec 19 9:38 AM ET: "All look right" (card).

- [x] **Samples gone from your editor.** Open edit mode on the live home: the index lists only your real case studies, no "Sample:" rows. (PR 204) Bernardo, Dec 19 9:31 AM ET: "everything works".
- [x] **Edit mode keeps the page whole.** Open a case study and home in edit mode: the top bar, the footer and the side margins are there, same as the public page. Your name goes to home and Work to the index, both still in edit mode. (PR 208) Bernardo, Dec 19 9:31 AM ET: "everything works".
- [x] **Placeholders and Publish's list.** In a throwaway study, add an empty Image, Video, Before / after and Figma block: each is a grey box with its name, and a new study's cover is one too. Click one: its tools open. Press Publish: it refuses and lists each one in plain words, like "Image (block 2): no picture yet." Fill or delete them and it publishes. (PR 215) Bernardo, Dec 19 9:31 AM ET: "everything works".

- [x] **One edit mode. FOUND BROKEN Dec 18, 10:12 AM ET.** On the phone, tapping the Page menu does nothing, so there is no way to exit edit mode except the URL bar. Cause found: in a case study the Page button sits behind the bar's ">" arrow, and the arrow was only a picture, so a tap did nothing (home and /photography were fine). Fixed in PR 199 (live Dec 18, 11:00 AM ET): no preview icons on phones or tablets, so Page shows on the bar, and the arrow is a real button. Try it: open the bar on a case study, tap Page, tap Exit edit mode. Stays open until the fix is tried on the phone. (PR 179) Bernardo, Dec 19 9:17 AM ET: "All three look right" (card, real iPhone).
- [x] **Make card.** On a case study with a published Make project, the card reads "Open project" and opens a new tab. Turn the phone sideways: still a new tab. (PR 196) Bernardo, Dec 19 9:17 AM ET: "All three look right" (card, real iPhone).
- [x] **Phone header.** Work, the envelope and the theme switch sit on one line with even gaps, on home, a case study and /photography. (PR 187) Bernardo, Dec 19 9:17 AM ET: "All three look right" (card, real iPhone).

- [x] **Nav spacing.** The gaps between Work, the icons and the switch look even on home, a case study and the footer. Safari may round differently from Chrome. (PR 187) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).
- [x] **Work link.** Click Work in the home header: the page rides down to the index at the scroll dot's pace. (PR 186) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).
- [x] **Reshaped blocks.** A case study with an image or video pulled taller or shorter looks the same as in Chrome. (PR 191) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).
- [x] **End of a case study.** The two rows (More like this, Something different), the Top dot (smooth ride up) and the footer's Work link look and act as in Chrome. (PRs 205, 207) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).
- [x] **Nav spacing.** Same look as the Safari check. (PR 187) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).
- [x] **End of a case study.** Same look as the Safari check, footer gaps included. (PRs 205, 207) Bernardo, Dec 19 9:17 AM ET: "All look right" (card).

- [x] Loop video toggle, phone and Safari. Closed Dec 19 9:16 AM ET: once a Vimeo loop plays, Vimeo's own controls take over, which Bernardo already accepted on Dec 18 ("I saw this last night and approved that its ok"). The check was written against the old behaviour. (PR 180)


- [x] Eyebrows in Title Case on the live site. Bernardo, Dec 18 4:35 PM ET: "confirmed, it looks good" (browser not stated). (PR 213)
- [x] Header summary width on the live case studies, page and edit mode. Bernardo, Dec 18 4:10 PM ET: "I took a look and it's g2g". (PR 212)
- [x] End of a case study on a real iPhone: the two smart rows, the Top dot and the footer Work link. Bernardo, Dec 18 2:08 PM ET: "works great". (PRs 205, 207)
- [x] Vimeo's own controls take over once a video is playing. Bernardo, Dec 18: can live with it, no change. (PRs 180, 191)
- [x] GitHub graph key, shades and hover lines in Safari and Firefox. Bernardo, Dec 17 8:09 PM ET. (PR 193)
- [x] GitHub's live shade levels match github.com (217 empty, 135, 7, 7, 3). Checked on the preview Dec 17. (PRs 192, 193)
- [x] Hold the dot and tap the dot on a real iPhone. Bernardo, Dec 16. Found two things, both fixed. (PRs 175, 177)
- [x] End rows in edit mode still reading Previous and Next: overtaken by PR 211 on Dec 18, which put the real rows there. Covered by the "Case study end in edit mode" line. Closed Dec 19 without a check. (PRs 205, 207, 211)
