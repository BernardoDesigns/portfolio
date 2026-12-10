import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  checkIfMatch,
  checkSlug,
  DraftConflictError,
  gitBlobSha,
  mediaKey,
  parseDraft,
  parsePublished,
  serialize,
  slugsIn,
  type DraftStore,
  type MediaStore,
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
  // Check-then-write per slug runs one at a time, so two saves with the same ifMatch can't both pass.
  const queues = new Map<string, Promise<unknown>>();
  const serial = <T>(slug: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.get(slug) ?? Promise.resolve()).then(work, work);
    queues.set(slug, next.catch(() => {}));
    return next;
  };

  async function assertPrecondition(slug: string, options: { ifMatch?: string; ifAbsent?: boolean } = {}) {
    const ifMatch = checkIfMatch(options.ifMatch);
    if (ifMatch === undefined && !options.ifAbsent) return;
    const current = await readIfThere(file(slug));
    if (options.ifAbsent ? current : !current || etagOf(current) !== ifMatch) throw new DraftConflictError(slug);
  }

  return {
    async load(slug) {
      const bytes = await readIfThere(file(slug));
      if (!bytes) return null;
      return { doc: parseDraft(slug, JSON.parse(bytes.toString("utf8")), `draft ${slug}`), etag: etagOf(bytes) };
    },
    async save(slug, raw, options) {
      const bytes = Buffer.from(serialize(parseDraft(slug, raw, `draft ${slug}`)));
      return serial(slug, async () => {
        await assertPrecondition(slug, options);
        await fs.mkdir(dir, { recursive: true });
        // Write then rename, so a reader never sees half a file.
        const tmp = `${file(slug)}.${randomUUID()}.tmp`;
        await fs.writeFile(tmp, bytes);
        await fs.rename(tmp, file(slug));
        return { etag: etagOf(bytes) };
      });
    },
    async list() {
      const names = await fs.readdir(dir).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return [] as string[];
        throw error;
      });
      const slugs = slugsIn(names);
      const drafts = await Promise.all(slugs.map(async (slug) => ({ slug, bytes: await readIfThere(file(slug)) })));
      return drafts.flatMap(({ slug, bytes }) => (bytes ? [{ slug, etag: etagOf(bytes) }] : []));
    },
    async delete(slug, options) {
      checkSlug(slug);
      await serial(slug, async () => {
        await assertPrecondition(slug, { ifMatch: options?.ifMatch });
        await fs.rm(file(slug), { force: true });
      });
    },
  };
}

/** Media as files: <dir>/<slug>/<name>. Write then rename, so a reader never sees half an image. */
export function fsMediaStore(dir: string): MediaStore {
  return {
    async put(slug, name, bytes) {
      const file = path.join(dir, mediaKey(slug, name));
      if (await readIfThere(file)) return;
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${randomUUID()}.tmp`;
      await fs.writeFile(tmp, bytes);
      await fs.rename(tmp, file);
    },
    get: (slug, name) => readIfThere(path.join(dir, mediaKey(slug, name))),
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
