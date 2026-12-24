import { withVisibility } from "../content/schema";
import { PublishConflictError, type LockedStore, type PublishedStore } from "./types";

/**
 * What is published, as the editor sees it: a locked study's private copy stands in for the repo's file, which a lock
 * removed. Reads find it, and a commit or a delete of a locked study goes to the private store, so nothing that
 * handles "the published study" can put a locked one back in the public repo by accident. Only an unlock does that
 * (lib/edit/lock), on the repo's own store.
 */
export function lockAware(repo: PublishedStore, locked: LockedStore): PublishedStore {
  return {
    ...repo,
    read: async (slug) => (await locked.read(slug)) ?? repo.read(slug),
    list: async () => [...new Set([...(await repo.list()), ...(await locked.list())])].sort(),
    readMedia: async (slug, name) => (await locked.readMedia(slug, name)) ?? repo.readMedia(slug, name),
    // The order is kept in the public repo, and a slug is most of a title: a locked study's stays out of it.
    async setOrder(slugs) {
      const out = new Set(await locked.list());
      return repo.setOrder(slugs.filter((slug) => !out.has(slug)));
    },
    async commit(commit) {
      if (!(await locked.has(commit.slug))) return repo.commit(commit);
      // A locked study stays hidden: shown, its title would be in the index, which is built from the public repo.
      const props = withVisibility(commit.doc.root.props, true, Boolean(commit.doc.root.props.offSite));
      return { ...(await locked.commit({ ...commit, doc: { ...commit.doc, root: { props } } })), commit: null };
    },
    async remove(slug, expect) {
      const copy = await locked.read(slug);
      if (!copy) return repo.remove(slug, expect);
      if (copy.sha !== expect) throw new PublishConflictError(slug);
      // A lock that stopped halfway can leave the repo's file behind: a delete takes that too, first.
      const left = await repo.read(slug);
      const commit = left ? (await repo.remove(slug, left.sha)).commit : null;
      await locked.remove(slug);
      return { commit };
    },
  };
}
