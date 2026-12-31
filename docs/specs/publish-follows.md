# SPEC: the publish follows you

Bernardo, Dec 31, 2026, 14:21 ET: "I  just made am edit to a case study page that is mid publish, then  navigated back to the home page and it didnt alert me that a publish action was in progress. I think this is bad UX and I want eames to sketch some solutions before I make this call". His pick on the sketch, 14:30 ET: "The publish follows you" (opt-2). Sketch record: `docs/sketches/leave-mid-publish/`.

## Before

A publish's build was known only to the page that pressed Publish (`build` state and `pollBuild` in `lib/puck/editor.tsx` and `lib/edit/home-editing.tsx`). Leaving that page is a full load and was allowed during the build, so the poll died with the page and no other page knew. An edit made during the build saved as a new draft and nothing said it was not in that publish.

## What it does

1. **The record.** When a publish lands with a commit, the page writes one record to this tab's sessionStorage (`publish-watch`, `lib/edit/publish-watch.ts`): the editor address that published, its name (a study's title in double quotes, `Home`, `Photography`), the commit, the time. One publish is followed at a time: a later publish replaces the record. A publish with no commit (a locked study, nothing changed) writes none.
2. **The ring.** On every editor page (a case study, home, Photography), while a record is fresh and this page is not itself showing that build, the folded dot wears the dashed publishing ring (`following` on `StatusChip`, `components/editor/PointerMenu.tsx`), whatever the page's own status. Its words for a screen reader are the page's own status, then `Publishing <name>`. Nothing else changes: the bar's Publish, status and Stop are this page's own. Nothing asks before he leaves.
3. **Following.** The page asks how the build is going at once on arrival, then every 5 s as the publishing page does (`useFollowedPublish`, `lib/edit/use-followed-publish.ts`, over `pollBuild`).
4. **The note.** When the followed build ends, the page shows a note in the layer above the dot, until it is read:
   - live: `<name> is live.`
   - live, with an edit made on the publishing page after its Publish: `<name> is live. The edit you made after pressing Publish is still a draft.`
   - failed or canceled (alert look): `<name> didn't go live: the build failed or was canceled, so the site still shows the previous version. The commit is in GitHub; Vercel says why.`
   - still building after 5 minutes (alert look): `<name> is still building. Check back later.`
   - three asks with no answer (alert look): `The build of <name> can't be checked from here. Vercel shows how it went.`
   Buttons: `Open it`, only on a page other than the one that published, which saves this page as any exit does and opens that page; `Done`. Esc with focus in the note is Done. Done ends the record; Open it ends it as the page leaves.
5. **Unread, it waits.** A note that was not closed shows again on the next editor page. A record ends when the note is read, when the publishing page itself says how the build went (it is still open and following: its own bar says Published or its own note says why not), or when Stop stops the build. A record older than one hour is not followed.
6. **The later edit.** On a case study, a draft that begins after its Publish (the publish removed the draft; a new one exists) marks the record. On home and Photography, any edit after their Publish marks it. On those two pages an edit already stopped the page following its own build; now the record takes over there too: the ring stays and the note is shown on that same page, without Open it.
7. **Back on the publishing page after a load** (he left and came back, or refreshed): it follows from the record like any other page, ring then note, without Open it.
8. **Phones.** The same dot and the same note; the note wraps inside the window.

## Gaps answered (gap test, Dec 31, 2026)

1. The 5 minutes count from this page's arrival, as `pollBuild` counts them, so each load starts them again. After "still building" the page stops asking; the note waits, and the next editor page asks afresh.
2. "Three asks with no answer" are three in a row on this page. An ask that throws (signed out, no network) is no answer. Asking stops with the note.
3. A second publish replaces the record without a word about the first: one publish is followed, the latest. A publish of the same page that has nothing to build ends that page's record.
4. On a case study that is still open and showing its own build, a later edit changes nothing there: its own bar says how the build went and that there are changes to publish. The "still a draft" sentence is for a page that isn't showing that.
5. The later edit is marked when it is made. Discard on that page unmarks it. The failed, still building and can't be checked notes never mention it.
6. The hour runs from the publish and covers an unread note too. An old record is ignored, not deleted; the next publish replaces it.
7. Order in the layer: what the page asks (a conflict, a discard, a delete), what he opened (the Page menu, History, Settings), its own Publish under way and its own trouble (a save or a publish that didn't go through, a stop he asked for) come first. The followed note comes before the page's own good news. The ring is on the folded dot only: with the bar up the dot is not drawn.
8. The live note is `role="status"`, the other three `role="alert"`. The note never takes focus: it arrives while he works. Esc is Done only while focus is in the note.
9. Open it shows on every note on a page other than the publishing one. If this page can't leave (a save failed, a publish under way), it stays, and the note and record stay. A study unpublished or deleted while its publish is followed ends the record, from its own Page menu and from home's row. A study renamed since keeps the name it was published under.
10. Signing out leaves the record: the next editor page in that tab within the hour follows it.
11. Editor pages are the three with the status dot: a case study, home, Photography. A duplicated tab copies the record and follows too.
12. After a load the publishing page has no Stop for that build. Stop on the page that published ends the record at once; a page that already asked sees the build canceled only if it asks before the record ends, which it doesn't: both are the same tab.

13. How a build ended is not kept in the record: every page asks afresh. The ring is drawn only after an ask answered "building", so a build that ended on the way goes straight to its note. An unread note can therefore read differently on the next page (live here, can't be checked there).
14. A later edit marks the record for as long as the record lasts: while the build runs, and after it, until the note is read.
15. The note shows with the bar up as well: it is in the layer above the bar, like every other note.

## Known and left

- Done or Esc from the keyboard leaves focus on the page, not on the dot.
- On home and Photography the later edit is marked as it is typed, so an edit whose save then fails is still spoken of.
- A study's "draft couldn't be read" alert and "home's changes didn't go with it" wait behind the followed note until Done.
- A publish that could not delete its draft never marks a later edit.
- On a study, Stop pressed and then the "home's changes didn't go with it" note read before the stop answers: the canceled-build note can show for a moment before the stop ends the record.
- That hand-over (a study's own note read mid-build, then the ring and the note on the same page) has no browser test: the test store can't make home's part of a publish fail.
- An ask about the build that never answers shows neither ring nor note on that page.

## Not in this build

- No question before leaving (opt-1) and no Publishing word on the index row (opt-3).
- Stop is offered only on the page that published, as before.
- Another tab or device does not show the ring: the record is this tab's.
- Leaving edit mode for the public site shows nothing there; the next editor page within the hour does.

## Test seam

The local store's build always said Live. It now says building while a file `.building-<commit>` (one publish) or `.building` (whichever comes next) sits beside the studies (`lib/stores/fs.ts`), so a browser test can hold a build. Nothing writes that file outside the tests. The GitHub store is untouched.

## Acceptance

- Publish a study, type an edit, open home before the build ends: home's dot has `data-shape="dashed"` and its words end `. Publishing "<title>"`; no layer is open; home's bar offers neither Stop nor Publishing.
- Photography shows the same ring.
- When the build ends on home, the layer reads `"<title>" is live. The edit you made after pressing Publish is still a draft.` with Open it and Done, `role="status"`, inside the window at 1280 and 390 wide.
- A reload before Done shows the note again. After Done the record is gone and a reload shows nothing.
- Open it lands on the study's editor, the record is gone, and the later edit is there as a draft.
- A record older than an hour shows no ring and no note.
- Nothing in `content/` or `public/media/` changes.
