import { cardOf, type LockedCard } from "../content/card";
import { ContentError, type CaseStudy } from "../content/schema";
import { checkCommit, gitBlobSha, IndexSyncError, PublishConflictError, type LockedStore, type Moves, type PublishedStore } from "./types";

/**
 * What site.json must say of the locked studies, read from the private store, which is the truth: the card of each one
 * the index lists (its eye is open), and the slugs of the hidden ones, which stay out of the order because a slug is
 * most of a title. over: studies as a publish under way is about to leave them (null: leaving the store, by an unlock
 * or a delete). A private copy that can't be parsed gets no card and stays out of the order; a store that doesn't
 * answer throws, so nothing is decided on a guess.
 */
export async function indexTruth(locked: LockedStore, over: ReadonlyMap<string, CaseStudy | null> = new Map()): Promise<{ cards: LockedCard[]; unlist: string[] }> {
  const cards: LockedCard[] = [];
  const unlist: string[] = [];
  for (const slug of [...new Set([...(await locked.list()), ...over.keys()])].sort()) {
    let doc = over.get(slug);
    if (doc === null) continue;
    if (doc === undefined) {
      try {
        doc = (await locked.read(slug))?.doc;
      } catch (error) {
        if (!(error instanceof ContentError || error instanceof SyntaxError)) throw error;
        console.error(`locked ${slug}: the private copy can't be read, so it has no card: ${error.message}`);
        unlist.push(slug);
        continue;
      }
      // Gone between the list and the read.
      if (!doc) continue;
    }
    if (doc.root.props.hidden) unlist.push(slug);
    else cards.push(cardOf(doc));
  }
  return { cards, unlist };
}

/**
 * The same, as a commit's moves. A study that gets a card is in the public repo from then on, by its title and summary:
 * its never-public mark is cleared first, so a delete never says otherwise.
 */
export async function indexMoves(locked: LockedStore, over?: ReadonlyMap<string, CaseStudy | null>): Promise<Required<Pick<Moves, "cards" | "unlist">>> {
  const truth = await indexTruth(locked, over);
  for (const { slug } of truth.cards) if (await locked.neverPublic(slug)) await locked.setNeverPublic(slug, false);
  return truth;
}

/**
 * Brings site.json up to date with the private store: the cards, and the order without the hidden locked studies. One
 * commit, or none when the file already says so. Safe to run again at any time: this is what repairs a stale card.
 */
export async function syncIndex(repo: PublishedStore, locked: LockedStore, message = "index: locked case studies"): Promise<{ commit: string | null }> {
  const { commit } = await repo.publishHome({}, { ...(await indexMoves(locked)), message });
  return { commit };
}

const said = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * What is published, as the editor sees it: a locked study's private copy stands in for the repo's file, which a lock
 * removed. Reads find it, and a commit or a delete of a locked study goes to the private store, so nothing that
 * handles "the published study" can put a locked one back in the public repo by accident. Only an unlock does that
 * (lib/edit/lock-publish), on the repo's own store. What the repo does hold of a locked study, its card when the index
 * lists it, is kept true by every write here: the private copy first, then site.json.
 */
export function lockAware(repo: PublishedStore, locked: LockedStore): PublishedStore {
  return {
    ...repo,
    read: async (slug) => (await locked.read(slug)) ?? repo.read(slug),
    list: async () => [...new Set([...(await repo.list()), ...(await locked.list())])].sort(),
    readMedia: async (slug, name) => (await locked.readMedia(slug, name)) ?? repo.readMedia(slug, name),
    // The order is kept in the public repo, and a slug is most of a title: a hidden locked study's stays out of it.
    async setOrder(slugs) {
      const moves = await indexMoves(locked);
      const out = new Set(moves.unlist);
      const open = slugs.filter((slug) => !out.has(slug));
      const { commit } = await repo.publishHome({ order: open }, { ...moves, message: "reorder: case studies" });
      // Nothing differed: the plain write still answers with a commit to follow.
      return commit ? { commit } : repo.setOrder(open);
    },
    async commit(commit) {
      if (!(await locked.has(commit.slug))) return repo.commit(commit);
      const sha = gitBlobSha(Buffer.from(checkCommit(commit)));
      // The same publish again, after its private write landed and its card didn't: the copy is there, only the card is left.
      const there = await locked.read(commit.slug).then(
        (copy) => copy?.sha === sha,
        () => false,
      );
      if (!there) await locked.commit(commit);
      try {
        return { sha, ...(await syncIndex(repo, locked)) };
      } catch (error) {
        throw new IndexSyncError(commit.slug, said(error), sha);
      }
    },
    async remove(slug, expect) {
      const copy = await locked.read(slug);
      if (!copy) return repo.remove(slug, expect);
      if (copy.sha !== expect) throw new PublishConflictError(slug);
      // A lock that stopped halfway can leave the repo's file behind: a delete takes that too, with the study's card and
      // its place in the order, in one commit. The repo first: if the private copy then can't be removed the study is
      // still whole, and deleting it again finishes.
      const left = await repo.read(slug);
      const moves = await indexMoves(locked, new Map([[slug, null]]));
      const { commit } = await repo.publishHome({}, { remove: left ? [{ slug, expect: left.sha }] : [], cards: moves.cards, unlist: [...moves.unlist, slug], message: `delete: ${slug}` });
      await locked.remove(slug);
      return { commit };
    },
  };
}
