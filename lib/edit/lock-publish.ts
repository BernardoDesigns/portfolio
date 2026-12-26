import { PHOTOS_SLUG, photoMedia } from "../content/photo-roll";
import { checkForPublish, mediaIn } from "../content/publish-checks";
import { ContentError, withVisibility, type CaseStudy } from "../content/schema";
import { readMedia, readOrMake } from "../media/variants";
import { DraftConflictError, indexMoves, MissingMediaError, type Commit, type DraftStore, type HomeChange, type LockedStore, type MediaStore, type Published, type PublishedStore } from "../stores";

/** Something about a lock that stops a save or a publish, in words the editor shows as they are. */
export class LockTrouble extends Error {
  override name = "LockTrouble";
}

type Stores = { repo: PublishedStore; locked: LockedStore; drafts: DraftStore; media: MediaStore };

/**
 * What a home change asks of the locks, checked against what is stored now. hidden: the study's eye as this publish
 * leaves it. The eye decides whether a study is listed, the lock decides whether it opens, and neither waits on the other.
 */
type Plan = {
  /** To lock: in the repo now, and not yet in the private store. */
  lock: { slug: string; page: Published; hidden: boolean }[];
  /**
   * To lock, never published: the checked draft, to write to the private store and nowhere else. etag: the draft's.
   * expect "any": a copy an earlier try left is written over. began: the draft began from a published version, so the
   * study was in the repo once.
   */
  fresh: { slug: string; doc: CaseStudy; etag: string; expect: null | "any"; hidden: boolean; began: boolean }[];
  /** Locked already, with the repo's file still there (a lock that stopped halfway): only the removal is left. */
  finish: { slug: string; expect: string }[];
  /** To unlock: the private copy, to put back in the repo. */
  unlock: { slug: string; copy: Published; hidden: boolean }[];
  /** Locked and staying so, with its eye pressed to what its private copy doesn't say yet. */
  eye: { slug: string; copy: Published; hidden: boolean }[];
};

/**
 * Reads the change's lock and eye presses against the stores. Any study can be locked, listed or hidden (the samples
 * are refused before this, where the draft is saved). Reads nothing when the change presses neither. A study that was
 * never published is locked from its draft, which must pass the publish checks, so it goes to the private store
 * without ever touching the repo. strict (a save): a study that isn't there can't be locked. A publish skips it
 * instead, so a study deleted since never blocks the rest.
 */
export async function lockPlan(change: HomeChange, { repo, locked, drafts }: Stores, strict = false): Promise<Plan> {
  const plan: Plan = { lock: [], fresh: [], finish: [], unlock: [], eye: [] };
  const asks = Object.entries(change.locked ?? {});
  const eyes = Object.entries(change.hidden ?? {});
  if (!asks.length && !eyes.length) return plan;
  const now = new Set(await locked.list());
  /** Studies whose eye is set with their lock or unlock, in the doc that moves. */
  const moving = new Set<string>();
  for (const [slug, lock] of asks) {
    if (!lock) {
      const copy = now.has(slug) ? await locked.read(slug) : null;
      if (copy) {
        plan.unlock.push({ slug, copy, hidden: change.hidden?.[slug] ?? copy.doc.root.props.hidden });
        moving.add(slug);
      }
      continue;
    }
    const page = await repo.read(slug);
    const draft = page
      ? null
      : await drafts.load(slug).catch((error: unknown) => {
          if (!(error instanceof ContentError || error instanceof SyntaxError)) throw error;
          // Locked already, it needs nothing from its draft.
          if (now.has(slug)) return null;
          throw new LockTrouble(`The draft of "${slug}" can't be read, so it can't be locked.`);
        });
    if (now.has(slug)) {
      if (page) plan.finish.push({ slug, expect: page.sha });
      // A draft that began from nothing, beside a private copy: a lock from that draft stopped halfway, and is done again.
      if (page || !draft || draft.doc.baseSha) continue;
    }
    if (!page && !draft) {
      if (strict) throw new LockTrouble(`"${slug}" isn't a case study any more, so there is nothing to lock.`);
      continue;
    }
    moving.add(slug);
    if (page) {
      plan.lock.push({ slug, page, hidden: change.hidden?.[slug] ?? page.doc.root.props.hidden });
      continue;
    }
    const check = await checkForPublish(draft!.doc);
    if (!check.ok) throw new LockTrouble(`"${slug}" isn't ready to publish yet: ${check.problems[0]}`);
    plan.fresh.push({ slug, doc: check.doc, etag: draft!.etag, expect: now.has(slug) ? "any" : null, hidden: change.hidden?.[slug] ?? check.doc.root.props.hidden, began: Boolean(draft!.doc.baseSha) });
  }
  for (const [slug, hidden] of eyes) {
    if (!now.has(slug) || moving.has(slug)) continue;
    // Its file is not in the repo, so the repo's own eye can't reach it: the flag goes to the private copy.
    const copy = await locked.read(slug);
    if (copy && copy.doc.root.props.hidden !== hidden) plan.eye.push({ slug, copy, hidden });
  }
  return plan;
}

/** The doc hidden, or shown, with the time of the change. As it is when it already says so, as the repo's own eye leaves it. */
function withEye(doc: CaseStudy, hidden: boolean): CaseStudy {
  if (doc.root.props.hidden === hidden) return doc;
  return { ...doc, updatedAt: new Date().toISOString(), root: { props: withVisibility(doc.root.props, hidden) } };
}

/**
 * Publishes the home change with its locks, unlocks and eyes, so that no failure at any step loses a study or puts a
 * locked study's body in the public repo.
 *
 * Lock: the study and every image it names are copied to the private store first, each read back and compared. Only
 * then does the one commit take its JSON and public/media/<slug>/ out of the repo, with the rest of the home publish,
 * and only if the JSON is still the one that was copied. If the commit fails, the copy is deleted where the repo can
 * be seen to still hold the file; otherwise it stays, which only keeps the study locked.
 *
 * Lock, never published: the checked draft and its uploaded images are written to the private store the same way, and
 * nothing of its body is ever handed to the repo. Its draft is deleted only once the commit has landed. If the commit
 * fails, the copy is deleted where the draft can be seen to still be there.
 *
 * The card: that same commit sets site.json's `locked` list to the card (lib/content/card) of every locked study that
 * is listed as this publish leaves it, and takes the hidden ones' slugs out of the order. The list is worked out from
 * the private store each time, not patched, so a card an earlier failure left stale is put right by any Publish.
 *
 * An eye pressed on a locked study is written to its private copy first, then the commit adds or drops its card. If
 * the commit fails the copy keeps the new eye and the old card stands until Publish is pressed again: a card that
 * lingers shows only what was public a moment ago, and a card that is missing only leaves the row out.
 *
 * Unlock: the same commit puts the JSON and images back, listed or hidden as its eye says, and drops its card. The
 * private copy is deleted only after the file reads back from the repo. Until then the study stays locked, and Publish
 * again finishes the job: every step here can be repeated.
 */
export async function publishWithLocks(change: HomeChange, stores: Stores): Promise<{ commit: string | null; shas: Record<string, string> }> {
  const { repo, locked, drafts, media } = stores;
  const plan = await lockPlan(change, stores);
  if ((plan.lock.length || plan.fresh.length || plan.finish.length) && !(await locked.settings())) {
    throw new LockTrouble("Set a password for locked case studies before locking one: without it nobody could open them.");
  }
  const shas: Record<string, string> = {};
  /** The private copies this publish made. elsewhere: whether the study can be seen to still be where it was copied from. */
  const copied: { slug: string; elsewhere: () => Promise<unknown> }[] = [];
  /**
   * Takes back the private copies this publish made, each only where its source is still there to be seen. Left in
   * place, a copy would count as the published one and hide whatever the repo has, an edit made meanwhile included.
   */
  const undo = async () => {
    for (const { slug, elsewhere } of copied) {
      if (!(await elsewhere().catch(() => null))) continue;
      await locked.remove(slug).catch((error: unknown) => console.error(`lock ${slug}: the private copy wasn't removed: ${(error as Error).message}`));
    }
  };
  /** The mark is cleared before a study's body can be in the repo beside it, so it never says "never" of one that was. */
  const wasPublic = async (slug: string) => {
    if (await locked.neverPublic(slug)) await locked.setNeverPublic(slug, false);
  };
  let landed: { commit: string | null; shas: Record<string, string> };
  try {
    const remove = [...plan.lock.map(({ slug, page }) => ({ slug, expect: page.sha })), ...plan.finish];
    /** The private store's studies as this publish leaves them, for the cards. null: leaving it. */
    const after = new Map<string, CaseStudy | null>();
    for (const { slug, page, hidden } of plan.lock) {
      const doc = withEye(page.doc, hidden);
      // Named before the write, so a copy that stopped halfway is taken back too.
      copied.push({ slug, elsewhere: () => repo.read(slug) });
      await wasPublic(slug);
      // A smaller copy the repo lacks (an image from before copies were made) is made from its base, as publish does.
      const fromRepo = (name: string) => readOrMake((file) => repo.readMedia(slug, file), name);
      shas[slug] = (await locked.commit({ slug, doc, expect: null, media: mediaIn(slug, doc), readMedia: fromRepo })).sha;
      after.set(slug, doc);
    }
    for (const { slug } of plan.finish) await wasPublic(slug);
    for (const { slug, doc: checked, expect, hidden, began } of plan.fresh) {
      const doc = withEye(checked, hidden);
      copied.push({ slug, elsewhere: () => drafts.load(slug) });
      shas[slug] = (await locked.commit({ slug, doc, expect, media: mediaIn(slug, doc), readMedia: (name) => readMedia(media, slug, name) })).sha;
      after.set(slug, doc);
      // Published from another tab since the plan was made: the commit takes that file out, as for any lock.
      const page = await repo.read(slug);
      if (page) remove.push({ slug, expect: page.sha });
      // Hidden, from a draft that began from nothing, with no file in the repo: nothing of it was ever public. Only
      // then is it marked, and a mark that can't be written just leaves the cautious words.
      if (page || began || !hidden) await wasPublic(slug);
      else await locked.setNeverPublic(slug, true).catch((error: unknown) => console.error(`lock ${slug}: not marked as never public: ${(error as Error).message}`));
    }
    for (const { slug, copy, hidden } of plan.eye) {
      const doc = withEye(copy.doc, hidden);
      shas[slug] = (await locked.commit({ slug, doc, expect: copy.sha, media: [], readMedia: async () => null })).sha;
      after.set(slug, doc);
    }
    const add: Commit[] = [];
    for (const { slug, copy, hidden } of plan.unlock) {
      await wasPublic(slug);
      after.set(slug, null);
      const doc = withEye(copy.doc, hidden);
      // The private copy is the published one, so it is written over whatever the repo may hold.
      add.push({ slug, doc, expect: "any", media: mediaIn(slug, doc), readMedia: (name) => locked.readMedia(slug, name) });
    }
    // The photography page's own photos go to the repo with the page's words, from the uploads the draft store keeps.
    const photos = change.photography?.photos;
    // The roll's files stay in the media store and are served from there (app/api/edit/media/[slug]/[name]): the
    // repository is public and keeps every file it ever held, so a photo never goes into it. Each one has to be there.
    for (const name of photos?.length ? photoMedia(photos) : []) {
      if (!(await readMedia(media, PHOTOS_SLUG, name))) throw new MissingMediaError(PHOTOS_SLUG, name);
    }
    landed = await repo.publishHome(change, { remove, add, ...(await indexMoves(locked, after)) });
  } catch (error) {
    await undo();
    throw error;
  }
  for (const { slug, etag } of plan.fresh) {
    // Published either way. A draft another tab saved meanwhile stays (ifMatch) and is that tab's to publish.
    await drafts.delete(slug, { ifMatch: etag }).catch((error: unknown) => {
      if (!(error instanceof DraftConflictError)) console.error(`lock ${slug}: the draft wasn't deleted: ${(error as Error).message}`);
    });
  }
  const left: string[] = [];
  for (const { slug } of plan.unlock) {
    const back = await repo.read(slug).catch(() => null);
    if (back?.sha !== landed.shas[slug]) {
      left.push(`"${slug}" couldn't be read back from the repo, so its private copy was kept and it is still locked.`);
      continue;
    }
    await locked.remove(slug).catch(() => left.push(`"${slug}" is back in the repo, but its private copy couldn't be removed, so it is still locked.`));
  }
  if (left.length) throw new LockTrouble(`${left.join(" ")} The rest is published. Publish again to finish.`);
  return { commit: landed.commit, shas: { ...shas, ...landed.shas } };
}
