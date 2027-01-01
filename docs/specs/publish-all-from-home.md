# SPEC: publish everything from home

Bernardo, Jan 1, 2027, 16:04 ET, over a screenshot of home's editor (two rows reading "Unpublished changes", the bar's Publish greyed): "if I have unpublished changes and navigate to the home page I should be able to publish all the changes from there as well instead of from individual pages".

No sketch round: he named the control (home's Publish) and what it does. The button's words and the calls under "My calls" are mine and are in the pull request for him to change.

## Before

Home's Publish sends home's own draft only: the index's order, eyes and locks, the bio and the story lines (`publishHome`, `lib/edit/home.ts`). It is lit only while that draft exists (`canPublish={drafted && !saving}`, `lib/edit/home-editing.tsx`). A case study's unpublished changes go only from that study's own editor (`publishDraft`, `lib/edit/actions.ts`), which also takes home along (Dec 28, 2026). So with two studies waiting and nothing changed on home, home's Publish is grey.

On Dec 28 he passed over "one Publish for everything" for a study's button. This does not change a study's button: it still sends that study and home. It changes home's.

## What it does

1. **What waits.** A study waits when its row on home reads "Unpublished changes": it is on the site (in the repo, or locked in the private store) and a draft of it is stored. A row reading "Draft" (never published) does not wait, and a sample study never does.
2. **The button.** On home, while at least one study waits, the bar's Publish is lit and reads `Publish all`, whether or not home has changes of its own. With no study waiting it reads `Publish` and is lit only for home's own draft, as before. While a study waits and home has no draft of its own, home's status reads `Unpublished changes` and the folded dot is pink: the kit lights Publish only beside a status that has something to publish, and it is true of what home's button now sends. Photography's Publish is not changed.
3. **One press** (`publishAll`, `lib/edit/actions.ts`) sends, in this order:
   1. home's own draft, if there is one, exactly as home's Publish did;
   2. each waiting study, in the index's order, as that study's own Publish would send its stored draft: the same checks, the same commit with its media, a locked study to the private store, and its draft deleted after.
4. **Home fails.** Nothing else is sent. The bar says why, as it does today, and the button offers the retry.
5. **A study fails** (its checks, the published file changed since its draft began, its draft can't be read, the store refused): it is skipped and stays a draft. The others still go. When the press is over the bar says, once for each skipped study: `"<Title>" wasn't published: <why>` Where the cause is one that study's editor settles, the why ends `Open it to fix.` The button stays `Publish all` while any study still waits.
6. **The rows.** A study that went reads "Published" at once, without a load.
7. **Builds.** Every commit starts a build. Where this deployment can stop builds, every build but the last commit's is stopped as spare, as a study's Publish with home does. The last is followed: the bar says Publishing, offers Stop once, and says how it ended. The publish is written down for the other editor pages under the name `Home` (the publish follows you).
8. **Nothing to build** (every study that went is locked and its card needed nothing, and home had no commit): the bar says Published at once.
9. **A preview deployment** refuses, in the words every publish there uses.

## My calls

- Never-published drafts stay out. Going live for the first time is a decision about one study; a blanket press should not make it.
- Home first. A lock or an eye pressed on home is then on the site before the study it belongs to is sent, so no study is refused for "its lock is waiting on the home page".
- One failing study does not hold the others back.
- No question before the press. The button's words say it sends everything, and the rows say which.
- A study open in another tab is sent as last saved. That tab then finds its draft gone and asks Keep mine or Load the published one, as it does today after any publish elsewhere.

- A study taken off the site (Unpublish) that has a draft stays off: the press does not put it back. Its row still reads "Unpublished changes", and it does not light the button.

## Gaps answered (gap test, Jan 1, 2027)

1. The kit greys Publish beside the status `Live` (`components/editor/tools.tsx`). No kit change: home's status is `Unpublished changes` while a study waits (point 2).
2. The browser tests share one store and run side by side, and several press home's Publish. There, Publish all may send only studies whose slug starts with `E2E_PUBLISH_ALL_ONLY` (`inPublishAll`, `lib/edit/slugs.ts`; ignored on Vercel, preview and production), and the one test that drafts such studies runs in a project of its own, after the rest.
3. A study is sent as its draft is stored when its turn comes, read on the server after home has gone. There is no tab to speak for it, so no tab conflict is checked.
4. `publishDraft` is split: `publishStudy` does one study, and a study's own Publish is that and then home, as before.
5. The server works out what waits. What is on the site is read before home goes, so a draft home has just put behind the password is not sent as "unpublished changes".
6. A home draft that can't be read: nothing goes, and the bar says so (changed after the Critic's read: a lock pressed on home may wait in that draft, and a study sent past it could land in the open). A study's own Publish still sends that study.
7. Home's publish can say it failed after its commit landed ("The rest is published. Publish again to finish."). Then no study is sent and the second press finishes, as today.
8. Spare builds: every commit before the last. The client stops them and Stop's answer is the first that could not be stopped, else the followed build's.
9. The rows learn what went from `HomeEditing` (`usePublishedAll`).
10. A study that went but whose draft is still stored (it couldn't be deleted, or another tab saved one meanwhile) keeps its row's words and still waits.
11. The whys: its checks, the first problem and `Open it to fix.`; the published page changed since the draft began, with `Open it to fix.`, never overwritten; a draft that can't be read, with `Open it to fix.`; the store's own words otherwise. A draft gone by its turn (published, discarded or taken off the site from another tab) is passed over in silence and no longer lights the button; when nothing else went, the page loads again.
12. A locked study whose private copy went but whose row in the index did not: the bar says `"<Title>": ` and the store's sentence, since "wasn't published" would be false. It still waits.
13. One alert holds every skipped study's sentence, in the order sent. No link in it: the row is the way in. How the build or a stop ended is said before it, never hidden by it.
14. Retry publish shows when the whole press failed and home has a draft or a study waits. A skip leaves `Publish all`.
15. While the press runs, a row's link does nothing. An edit on home made during it starts a new draft and stays on the page. No answer at all from the server loads the page again, as the stores then have it.
16. Stop cancels builds, not commits: the studies' files are in the repo and their rows read Published, and the bar's stop words say the site still shows the version before. The next publish's build carries them.
17. See "My calls": a study taken off the site stays off.
18. A second press while one runs does nothing. The record for the other editor pages is named `Home`, whatever went.

## Known and left

- On a real deployment each study is its own commit and build. Without a build stopper set up, every build runs.
- The press is one server action. Many studies with many new images take as long as their publishes one after another.
- A skipped study's sentence stays in the bar until the next edit or press.

## Acceptance

1. Home's editor with two studies waiting and no home draft: Publish is lit and reads `Publish all`. With none waiting: `Publish`, greyed.
2. A press publishes both studies' stored drafts and deletes those drafts; both rows read "Published"; the button reads `Publish` and is greyed.
3. With a home draft too, home's changes are on the site after the same press.
4. A waiting study whose draft fails its checks stays a draft with its row unchanged, the other is published, and the bar names the skipped one and why.
5. A never-published draft and a sample study are not touched.
6. Home's publish failing sends no study.
7. A study's own Publish and Photography's Publish behave as before.
