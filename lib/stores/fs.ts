import fs from "node:fs/promises";
import path from "node:path";
import {
  checkSlug,
  DraftConflictError,
  gitBlobSha,
  parseDraft,
  parsePublished,
  serialize,
  slugsIn,
  type DraftStore,
  type PublishedStore,
} from "./types";

/** Local stand-ins for Blob and GitHub, so dev, walks and CI never touch the network. */

const readIfThere = (file: string) =>
  fs.readFile(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });

/** Drafts as files: <dir>/<slug>.json. The etag is a hash of the bytes, so any change moves it. */
export function fsDraftStore(dir: string): DraftStore {
  const file = (slug: string) => path.join(dir, `${checkSlug(slug)}.json`);
  const etagOf = gitBlobSha;

  async function assertMatch(slug: string, ifMatch: string | undefined) {
    if (ifMatch === undefined) return;
    const current = await readIfThere(file(slug));
    if (!current || etagOf(current) !== ifMatch) throw new DraftConflictError(slug);
  }

  return {
    async load(slug) {
      const bytes = await readIfThere(file(slug));
      if (!bytes) return null;
      return { doc: parseDraft(slug, JSON.parse(bytes.toString("utf8")), `draft ${slug}`), etag: etagOf(bytes) };
    },
    async save(slug, raw, options) {
      const bytes = Buffer.from(serialize(parseDraft(slug, raw, `draft ${slug}`)));
      await assertMatch(slug, options?.ifMatch);
      await fs.mkdir(dir, { recursive: true });
      // Write then rename, so a reader never sees half a file.
      const tmp = `${file(slug)}.${process.pid}.tmp`;
      await fs.writeFile(tmp, bytes);
      await fs.rename(tmp, file(slug));
      return { etag: etagOf(bytes) };
    },
    async list() {
      const slugs = slugsIn(await fs.readdir(dir).catch(() => [] as string[]));
      const drafts = await Promise.all(slugs.map(async (slug) => ({ slug, bytes: await readIfThere(file(slug)) })));
      return drafts.flatMap(({ slug, bytes }) => (bytes ? [{ slug, etag: etagOf(bytes) }] : []));
    },
    async delete(slug, options) {
      await assertMatch(slug, options?.ifMatch);
      await fs.rm(file(slug), { force: true });
    },
  };
}

/** Published case studies read from the repo's own folder, with the sha GitHub would report for each file. */
export function fsPublishedStore(dir: string): PublishedStore {
  return {
    async read(slug) {
      const bytes = await readIfThere(path.join(dir, `${checkSlug(slug)}.json`));
      if (!bytes) return null;
      return { doc: parsePublished(slug, JSON.parse(bytes.toString("utf8")), `${slug}.json`), sha: gitBlobSha(bytes) };
    },
    async list() {
      return slugsIn(await fs.readdir(dir));
    },
  };
}
