import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  checkCommit,
  checkIfMatch,
  checkReadBack,
  parseLockSettings,
  checkSlug,
  DraftConflictError,
  gitBlobSha,
  mediaKey,
  MissingMediaError,
  orderIn,
  parseDraft,
  parsePublished,
  PublishConflictError,
  serialize,
  slugsIn,
  withOrder,
  cleanLines,
  cleanSentence,
  linesIn,
  sentenceIn,
  bioIn,
  withLines,
  withSentence,
  homeDraftOf,
  parseShelf,
  parseHomeChange,
  parseHomeDraft,
  photographyIn,
  withHidden,
  withHome,
  withIndex,
  type DraftStore,
  type Commit,
  type HomeDraftStore,
  type LabelShelf,
  type LockedStore,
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

/** The home draft as one file. Write then rename, so a reader never sees half of it. */
export function fsHomeDraftStore(file: string): HomeDraftStore {
  return {
    async load() {
      const bytes = await readIfThere(file);
      return bytes ? parseHomeDraft(JSON.parse(bytes.toString("utf8"))) : null;
    },
    async save(change) {
      const draft = homeDraftOf(change);
      await writeAtomic(file, `${JSON.stringify(draft, null, 2)}\n`);
      return draft;
    },
    delete: () => fs.rm(file, { force: true }),
  };
}

/** The label shelf as one file. */
export function fsLabelShelf(file: string): LabelShelf {
  return {
    async load() {
      const bytes = await readIfThere(file);
      return bytes ? parseShelf(JSON.parse(bytes.toString("utf8"))) : [];
    },
    save: (labels) => writeAtomic(file, `${JSON.stringify(parseShelf(labels), null, 2)}\n`),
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
    // Locally the browser posts the file itself, so nothing lands here but what a test puts in <dir>/_originals/. The
    // underscore keeps it apart from every slug's folder. The route checks the path's shape before it gets here.
    original: (pathname) => readIfThere(path.join(dir, "_originals", pathname.replace(/^originals\//, ""))),
    clear: (slug) => fs.rm(path.join(dir, checkSlug(slug)), { recursive: true, force: true }),
  };
}

/** Write then rename, so a reader never sees half a file. */
async function writeAtomic(file: string, bytes: Buffer | string) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, bytes);
  await fs.rename(tmp, file);
}

/**
 * Published case studies read from the repo's own folder, with the sha GitHub would report for each file. Commit writes
 * the JSON there and media to <mediaDir>/<slug>/: in dev that's the working tree, to commit by hand; e2e points both
 * at temp folders.
 */
export function fsPublishedStore(dir: string, mediaDir = path.join(dir, "../../public/media"), siteFile = path.join(dir, "../site.json")): PublishedStore {
  let queue: Promise<unknown> = Promise.resolve();
  const siteText = async () => (await readIfThere(siteFile))?.toString("utf8") ?? null;
  /**
   * What a commit writes, checked first: the media the folder lacks, then the JSON. Nothing when the folder already has
   * all of it, unless always.
   */
  async function filesOf({ slug, expect, media, readMedia }: Commit, body: string, always = false): Promise<[string, Buffer | string][]> {
    const current = await readIfThere(path.join(dir, `${slug}.json`));
    if (expect !== "any" && (current ? gitBlobSha(current) : null) !== expect) throw new PublishConflictError(slug);
    const files: [string, Buffer | string][] = [];
    for (const name of media) {
      const file = path.join(mediaDir, mediaKey(slug, name));
      if (await readIfThere(file)) continue;
      const bytes = await readMedia(name);
      if (!bytes) throw new MissingMediaError(slug, name);
      files.push([file, bytes]);
    }
    if (!always && !files.length && current?.toString("utf8") === body) return [];
    return [...files, [path.join(dir, `${slug}.json`), body]];
  }
  return {
    order: async () => orderIn(await siteText()),
    sentence: async () => sentenceIn(await siteText()),
    bio: async () => bioIn(await siteText()),
    photography: async () => photographyIn(await siteText()),
    async setSentence(sentence) {
      const clean = cleanSentence(sentence);
      const run = queue.then(async () => {
        const body = withSentence(await siteText(), clean);
        await writeAtomic(siteFile, body);
        return { commit: gitBlobSha(Buffer.from(body)) };
      });
      queue = run.catch(() => {});
      return run;
    },
    lines: async () => linesIn(await siteText()),
    async setLines(lines) {
      const clean = cleanLines(lines);
      const run = queue.then(async () => {
        const body = withLines(await siteText(), clean);
        await writeAtomic(siteFile, body);
        return { commit: gitBlobSha(Buffer.from(body)) };
      });
      queue = run.catch(() => {});
      return run;
    },
    async setOrder(slugs) {
      const run = queue.then(async () => {
        const body = withOrder(await siteText(), slugs);
        await writeAtomic(siteFile, body);
        return { commit: gitBlobSha(Buffer.from(body)) };
      });
      queue = run.catch(() => {});
      return run;
    },
    async publishHome(raw, moves = {}) {
      const change = parseHomeChange(raw);
      const adds = (moves.add ?? []).map((commit) => ({ commit, body: checkCommit(commit) }));
      const run = queue.then(async () => {
        const writes: [string, string | Buffer][] = [];
        const shas: Record<string, string> = {};
        const before = await siteText();
        const site = withIndex(withHome(before, change), moves.cards, moves.unlist);
        if (site !== null && site !== before) writes.push([siteFile, site]);
        const moved = new Set([...(moves.remove ?? []), ...adds.map(({ commit }) => commit)].map(({ slug }) => slug));
        for (const [slug, hidden] of Object.entries(change.hidden ?? {})) {
          if (moved.has(slug)) continue;
          const file = path.join(dir, `${slug}.json`);
          const current = await readIfThere(file);
          const body = current && withHidden(slug, current.toString("utf8"), hidden);
          if (!body) continue;
          writes.push([file, body]);
          shas[slug] = gitBlobSha(Buffer.from(body));
        }
        // Every check before any write, as GitHub's one commit would: a study that moved on stops the whole publish.
        for (const { slug, expect } of moves.remove ?? []) {
          const current = await readIfThere(path.join(dir, `${checkSlug(slug)}.json`));
          if (!current || gitBlobSha(current) !== expect) throw new PublishConflictError(slug);
        }
        for (const { commit, body } of adds) {
          const files = await filesOf(commit, body);
          shas[commit.slug] = gitBlobSha(Buffer.from(body));
          // The JSON last, after its images, so the file is never there without them.
          writes.push(...files);
        }
        for (const [file, body] of writes) await writeAtomic(file, body);
        for (const { slug } of moves.remove ?? []) {
          await fs.rm(path.join(dir, `${slug}.json`));
          await fs.rm(path.join(mediaDir, slug), { recursive: true, force: true });
        }
        const said = [...writes.map(([, body]) => body), ...(moves.remove ?? []).map(({ slug }) => `gone ${slug}`)];
        return { commit: said.length ? gitBlobSha(Buffer.concat(said.map((part) => Buffer.from(part)))) : null, shas };
      });
      queue = run.catch(() => {});
      return run;
    },
    async commit(commit) {
      const body = checkCommit(commit);
      // One commit at a time, so the check and the write can't interleave with another's.
      const run = queue.then(async () => {
        const files = await filesOf(commit, body, true);
        for (const [file, bytes] of files) await writeAtomic(file, bytes);
        const sha = gitBlobSha(Buffer.from(body));
        return { sha, commit: sha };
      });
      queue = run.catch(() => {});
      return run;
    },
    async remove(slug, expect) {
      const run = queue.then(async () => {
        const current = await readIfThere(path.join(dir, `${checkSlug(slug)}.json`));
        if (!current || gitBlobSha(current) !== expect) throw new PublishConflictError(slug);
        // The JSON first, as GitHub's one commit would leave it: a failure after it only leaves unreferenced files.
        await fs.rm(path.join(dir, `${slug}.json`));
        await fs.rm(path.join(mediaDir, slug), { recursive: true, force: true });
        return { commit: expect };
      });
      queue = run.catch(() => {});
      return run;
    },
    readMedia: (slug, name) => readIfThere(path.join(mediaDir, mediaKey(slug, name))),
    // Nothing builds locally: the files are already what the site reads. A browser test that needs a build to take its
    // time leaves a file beside the studies, and the build runs until the file is gone: .building-<commit> for one
    // publish, .building for whichever comes next, before its commit is known.
    build: async (commit) =>
      (await readIfThere(path.join(dir, ".building"))) || (/^[\w-]+$/.test(commit) && (await readIfThere(path.join(dir, `.building-${commit}`)))) ? "building" : "live",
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

/**
 * Locked studies as files, outside the repo's content: <dir>/<slug>.json, their images in <dir>/_media/<slug>/, the
 * never-public marks in <dir>/_never-public/, and the password's hash in <dir>/_settings.json. The underscores keep
 * them apart from every slug.
 */
export function fsLockedStore(dir: string): LockedStore {
  const file = (slug: string) => path.join(dir, `${checkSlug(slug)}.json`);
  const mediaFile = (slug: string, name: string) => path.join(dir, "_media", mediaKey(slug, name));
  const settingsFile = path.join(dir, "_settings.json");
  const neverFile = (slug: string) => path.join(dir, "_never-public", checkSlug(slug));
  const closedFile = path.join(dir, "_site-closed");
  const photosFile = path.join(dir, "_photos-closed");
  let queue: Promise<unknown> = Promise.resolve();
  return {
    has: async (slug) => (await readIfThere(file(slug))) !== null,
    neverPublic: async (slug) => (await readIfThere(neverFile(slug))) !== null,
    setNeverPublic: (slug, never) => (never ? writeAtomic(neverFile(slug), "never in the public repo\n") : fs.rm(neverFile(slug), { force: true })),
    siteClosed: async () => (await readIfThere(closedFile)) !== null,
    setSiteClosed: (closed) => (closed ? writeAtomic(closedFile, "closed to visitors\n") : fs.rm(closedFile, { force: true })),
    photosClosed: async () => (await readIfThere(photosFile)) !== null,
    setPhotosClosed: (closed) => (closed ? writeAtomic(photosFile, "behind the password\n") : fs.rm(photosFile, { force: true })),
    async list() {
      const names = await fs.readdir(dir).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return [] as string[];
        throw error;
      });
      return slugsIn(names);
    },
    async read(slug) {
      const bytes = await readIfThere(file(slug));
      if (!bytes) return null;
      return { doc: parsePublished(slug, JSON.parse(bytes.toString("utf8")), `locked ${slug}`), sha: gitBlobSha(bytes) };
    },
    async commit(commit) {
      const body = Buffer.from(checkCommit(commit));
      const { slug, expect, media, readMedia } = commit;
      const run = queue.then(async () => {
        const current = await readIfThere(file(slug));
        if (expect !== "any" && (current ? gitBlobSha(current) : null) !== expect) throw new PublishConflictError(slug);
        for (const name of media) {
          if (await readIfThere(mediaFile(slug, name))) continue;
          const bytes = await readMedia(name);
          if (!bytes) throw new MissingMediaError(slug, name);
          await writeAtomic(mediaFile(slug, name), bytes);
          checkReadBack(`The image /media/${slug}/${name}`, bytes, await readIfThere(mediaFile(slug, name)));
        }
        await writeAtomic(file(slug), body);
        checkReadBack(`${slug}.json`, body, await readIfThere(file(slug)));
        return { sha: gitBlobSha(body) };
      });
      queue = run.catch(() => {});
      return run;
    },
    readMedia: async (slug, name) => readIfThere(mediaFile(slug, name)),
    async remove(slug) {
      await fs.rm(file(slug), { force: true });
      await fs.rm(path.join(dir, "_media", slug), { recursive: true, force: true });
      await fs.rm(neverFile(slug), { force: true });
    },
    async settings() {
      const bytes = await readIfThere(settingsFile);
      try {
        return bytes ? parseLockSettings(JSON.parse(bytes.toString("utf8"))) : null;
      } catch {
        return null;
      }
    },
    async setPassword(hash) {
      const settings = { hash, version: randomUUID() };
      await writeAtomic(settingsFile, `${JSON.stringify(settings, null, 2)}\n`);
      return settings;
    },
  };
}
