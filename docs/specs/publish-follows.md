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
   Buttons: `Open it`, only on a page other than the one that published, which saves this page as any exit does and opens that page; `Done`. Esc in the note is Done. Either ends the record.
5. **Unread, it waits.** A note that was not closed shows again on the next editor page. A record ends when the note is read, when the publishing page itself says how the build went (it is still open and following: its own bar says Published or its own note says why not), or when Stop stops the build. A record older than one hour is not followed.
6. **The later edit.** On a case study, a draft that begins after its Publish (the publish removed the draft; a new one exists) marks the record. On home and Photography, any edit after their Publish marks it. On those two pages an edit already stopped the page following its own build; now the record takes over there too: the ring stays and the note is shown on that same page, without Open it.
7. **Back on the publishing page after a load** (he left and came back, or refreshed): it follows from the record like any other page, ring then note, without Open it.
8. **Phones.** The same dot and the same note; the note wraps inside the window.

## Not in this build

- No question before leaving (opt-1) and no Publishing word on the index row (opt-3).
- Stop is offered only on the page that published, as before.
- Another tab or device does not show the ring: the record is this tab's.
- Leaving edit mode for the public site shows nothing there; the next editor page within the hour does.

## Test seam

The local store's build always said Live. It now says building while a file `.building-<commit>` sits beside the studies (`lib/stores/fs.ts`), so a browser test can hold a build. Nothing writes that file outside the tests. The GitHub store is untouched.

## Acceptance

- Publish a study, type an edit, open home before the build ends: home's dot has `data-shape="dashed"` and its words end `. Publishing "<title>"`; no layer is open; home's bar offers neither Stop nor Publishing.
- Photography shows the same ring.
- When the build ends on home, the layer reads `"<title>" is live. The edit you made after pressing Publish is still a draft.` with Open it and Done, `role="status"`, inside the window at 1280 and 390 wide.
- A reload before Done shows the note again. After Done the record is gone and a reload shows nothing.
- Open it lands on the study's editor, the record is gone, and the later edit is there as a draft.
- A record older than an hour shows no ring and no note.
- Nothing in `content/` or `public/media/` changes.
